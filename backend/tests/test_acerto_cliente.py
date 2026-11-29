"""Acerto de saldo por cliente em Contas a Receber.

O acerto recebe um valor (todo o saldo ou uma parte) e distribui nas contas
em aberto do cliente, da mais antiga para a mais nova.
"""


def _cliente(client, auth, nome: str) -> int:
    r = client.post('/api/clientes', headers=auth, json={'nome': nome})
    assert r.status_code == 201, r.text
    return r.json()['cliente']['id']


def _conta(client, auth, cliente_id: int, valor: float, vencimento: str | None = None) -> int:
    r = client.post('/api/contas-receber', headers=auth, json={
        'cliente_id': cliente_id,
        'valor_total': valor,
        'data_vencimento': vencimento,
    })
    assert r.status_code == 201, r.text
    return r.json()['conta']['id']


def _conta_atual(client, auth, conta_id: int) -> dict:
    r = client.get(f'/api/contas-receber/{conta_id}', headers=auth)
    assert r.status_code == 200, r.text
    return r.json()['conta']


def test_acerto_parcial_distribui_da_conta_mais_antiga(client, auth):
    cid = _cliente(client, auth, 'Acerto Parcial')
    antiga = _conta(client, auth, cid, 10.0, '2026-01-10')
    media = _conta(client, auth, cid, 20.0, '2026-02-10')
    nova = _conta(client, auth, cid, 30.0, '2026-03-10')

    r = client.post(f'/api/contas-receber/clientes/{cid}/acertar', headers=auth,
                    json={'valor': 25.0, 'forma': 'dinheiro'})
    assert r.status_code == 200, r.text
    dados = r.json()
    assert dados['aplicado'] == 25.0
    assert dados['quitadas'] == 1
    assert dados['restante'] == 35.0

    assert _conta_atual(client, auth, antiga)['status'] == 'pago'
    media_atual = _conta_atual(client, auth, media)
    assert media_atual['status'] == 'parcial'
    assert media_atual['valor_pendente'] == 5.0
    nova_atual = _conta_atual(client, auth, nova)
    assert nova_atual['status'] == 'pendente'
    assert nova_atual['valor_pendente'] == 30.0

    ultimo = media_atual['pagamentos'][-1]
    assert ultimo['valor'] == 15.0
    assert ultimo['forma'] == 'dinheiro'
    assert ultimo['referencia'].startswith('acerto:')


def test_acerto_total_quita_todas_as_contas(client, auth):
    cid = _cliente(client, auth, 'Acerto Total')
    a = _conta(client, auth, cid, 12.5)
    b = _conta(client, auth, cid, 7.5)

    r = client.post(f'/api/contas-receber/clientes/{cid}/acertar', headers=auth,
                    json={'valor': 20.0, 'forma': 'pix'})
    assert r.status_code == 200, r.text
    dados = r.json()
    assert dados['aplicado'] == 20.0
    assert dados['quitadas'] == 2
    assert dados['restante'] == 0.0
    assert _conta_atual(client, auth, a)['status'] == 'pago'
    assert _conta_atual(client, auth, b)['status'] == 'pago'


def test_acerto_recusa_valor_maior_que_o_saldo(client, auth):
    cid = _cliente(client, auth, 'Acerto Excesso')
    _conta(client, auth, cid, 10.0)
    r = client.post(f'/api/contas-receber/clientes/{cid}/acertar', headers=auth,
                    json={'valor': 10.01, 'forma': 'dinheiro'})
    assert r.status_code == 400, r.text
    assert 'total em aberto' in r.json()['detail']


def test_acerto_recusa_cliente_sem_conta_em_aberto(client, auth):
    cid = _cliente(client, auth, 'Acerto Sem Conta')
    r = client.post(f'/api/contas-receber/clientes/{cid}/acertar', headers=auth,
                    json={'valor': 5.0, 'forma': 'dinheiro'})
    assert r.status_code == 400, r.text
    assert 'não tem contas em aberto' in r.json()['detail']


def test_acerto_valor_zero_nao_passa(client, auth):
    cid = _cliente(client, auth, 'Acerto Zero')
    _conta(client, auth, cid, 10.0)
    r = client.post(f'/api/contas-receber/clientes/{cid}/acertar', headers=auth,
                    json={'valor': 0, 'forma': 'dinheiro'})
    assert r.status_code == 422

    assert client.post(f'/api/contas-receber/clientes/{cid}/acertar', headers=auth,
                       json={'valor': 5.0, 'forma': 'boleto'}).status_code == 422


def test_acerto_do_mes_preserva_outros_meses_e_repete_sem_duplicar(client, auth, monkeypatch):
    from uuid import uuid4
    import contas_receber

    cid = _cliente(client, auth, 'Acerto mês comercial')
    monkeypatch.setattr(contas_receber, '_agora', lambda: '2026-05-17T19:00:00+00:00')
    primeira = _conta(client, auth, cid, 10.0)
    monkeypatch.setattr(contas_receber, '_agora', lambda: '2026-06-01T03:59:59+00:00')
    segunda = _conta(client, auth, cid, 20.0)
    monkeypatch.setattr(contas_receber, '_agora', lambda: '2026-06-01T04:00:00+00:00')
    proximo_mes = _conta(client, auth, cid, 40.0)

    listadas = client.get('/api/contas-receber', headers=auth).json()['contas']
    meses = {c['id']: c['mes_origem'] for c in listadas}
    assert [meses[i] for i in (primeira, segunda, proximo_mes)] == ['2026-05', '2026-05', '2026-06']

    rota = f'/api/contas-receber/clientes/{cid}/acertar'
    pagamento = {'mes': '2026-05', 'valor': 12.0, 'forma': 'dinheiro', 'referencia': str(uuid4())}
    feito = client.post(rota, headers=auth, json=pagamento)
    assert feito.status_code == 200, feito.text
    assert feito.json()['restante'] == 18.0
    assert feito.json()['quitadas'] == 1
    assert client.post(rota, headers=auth, json=pagamento).json() == feito.json()
    assert client.post(rota, headers=auth, json={**pagamento, 'valor': 13.0}).status_code == 409
    assert len(_conta_atual(client, auth, primeira)['pagamentos']) == 1
    assert _conta_atual(client, auth, segunda)['valor_pendente'] == 18.0

    quita = {'mes': '2026-05', 'valor': 17.0, 'quitar': True, 'forma': 'pix'}
    assert client.post(rota, headers=auth, json=quita).status_code == 409
    quitado = client.post(rota, headers=auth, json={**quita, 'valor': 18.0})
    assert quitado.status_code == 200, quitado.text
    assert quitado.json()['restante'] == 0
    assert _conta_atual(client, auth, proximo_mes)['valor_pendente'] == 40.0


def test_falha_no_segundo_item_reverte_acerto_inteiro(client, auth, monkeypatch):
    from database import db

    cid = _cliente(client, auth, 'Acerto rollback')
    primeira = _conta(client, auth, cid, 10.0, '2026-11-15')
    segunda = _conta(client, auth, cid, 15.0, '2026-11-16')
    original = db._pagar_conta_receber

    def falhar_segunda(conta_id, *args, **kwargs):
        if conta_id == segunda:
            raise ValueError('Existe cobrança pendente.')
        return original(conta_id, *args, **kwargs)

    monkeypatch.setattr(db, '_pagar_conta_receber', falhar_segunda)
    r = client.post(f'/api/contas-receber/clientes/{cid}/acertar', headers=auth, json={'valor': 25.0})
    assert r.status_code == 409
    assert _conta_atual(client, auth, primeira)['valor_pendente'] == 10.0
    assert not _conta_atual(client, auth, primeira)['pagamentos']
    assert _conta_atual(client, auth, segunda)['valor_pendente'] == 15.0


def test_senha_protege_pagamentos_e_pix_mensal_so_baixa_apos_confirmacao(client, auth, monkeypatch):
    from uuid import uuid4
    from auth import _agora, _hash_senha
    from database import db
    import contas_receber

    monkeypatch.setattr(contas_receber, '_agora', lambda: '2026-11-15T12:00:00+00:00')
    monkeypatch.setattr(contas_receber, '_pix_config', lambda: ('12345678900', 'Mercado QA', 'Querencia'))
    dashboard = 'Painel#Teste!4026'
    senha = 'Fiado#Teste!3026'
    db.set_dashboard_senha(_hash_senha(dashboard))
    configuracao = '/api/auth/recebimentos/senha'
    nomes = {'titular': 'James QA', 'operador': 'Eliza QA'}
    try:
        assert client.put(configuracao, headers=auth, json={**nomes, 'senha_operador': senha}).status_code == 403
        assert client.put(configuracao, headers=auth,
                          json={**nomes, 'senha_operador': dashboard, 'senha_atual': dashboard}).status_code == 400
        assert client.put(configuracao, headers=auth,
                          json={**nomes, 'senha_operador': senha, 'senha_atual': dashboard}).status_code == 200
        status = client.get('/api/auth/recebimentos/status', headers=auth).json()
        assert status == {'protegido': True, 'painel_protegido': True, **nomes}
        assert client.put(configuracao, headers=auth,
                          json={**nomes, 'senha_operador': senha, 'senha_atual': senha}).status_code == 403
        for credencial, esperado in ((senha, 401), (dashboard, 200)):
            entrada = client.post('/api/auth/painel/entrar', headers=auth, json={'senha': credencial})
            assert entrada.status_code == esperado
        assert client.get('/api/dashboard', headers={**auth, 'X-Painel-Token': entrada.json()['token']}).status_code == 200

        cid = _cliente(client, auth, 'Cliente PIX mensal')
        conta = _conta(client, auth, cid, 27.50)
        cliente = f'/api/contas-receber/clientes/{cid}'
        individual = f'/api/contas-receber/{conta}'
        ref = str(uuid4())
        pedido = {'mes': '2026-11', 'valor': 12.25, 'forma': 'pix', 'referencia': ref}
        for rota, dados in [
            (f'{cliente}/acertar', pedido),
            (f'{cliente}/pix', pedido),
            (f'{individual}/pagar', {'valor': 4, 'forma': 'dinheiro'}),
            (f'{individual}/pix', {'valor': 4}),
            (f'{individual}/cobrancas', {'valor': 4, 'forma': 'debito', 'referencia': ref}),
        ]:
            assert client.post(rota, headers=auth, json=dados).status_code == 403
        assert client.post(f'{cliente}/acertar', headers=auth,
                           json={**pedido, 'senha': 'senha-incorreta'}).status_code == 403

        qr = client.post(f'{cliente}/pix', headers=auth, json={**pedido, 'senha': senha})
        assert qr.status_code == 200, qr.text
        assert '540512.25' in qr.json()['pix']['payload']
        assert qr.json()['pix']['qr_base64'].startswith('iVBOR')
        assert _conta_atual(client, auth, conta)['valor_pendente'] == 27.5

        recebido = client.post(f'{cliente}/acertar', headers=auth, json={**pedido, 'senha': senha})
        assert recebido.status_code == 200, recebido.text
        assert recebido.json()['restante'] == 15.25
        assert recebido.json()['autorizado_por'] == 'Eliza QA'
        pix_baixado = _conta_atual(client, auth, conta)['pagamentos'][0]
        assert pix_baixado['forma'] == 'pix'
        assert pix_baixado['autorizado_por'] == 'Eliza QA'
        assert client.post(f'{individual}/pagar', headers=auth,
                           json={'valor': 15.25, 'senha': dashboard}).status_code == 200
        quitada = _conta_atual(client, auth, conta)
        assert quitada['status'] == 'pago'
        assert quitada['pagamentos'][-1]['autorizado_por'] == 'James QA'
    finally:
        config = db.get_config_loja()
        db.set_autorizadores_recebimentos(
            '', '', '', '',
            (config.get('dashboard_senha_hash') or '', config.get('recebimentos_operador_hash') or ''), _agora(),
        )
