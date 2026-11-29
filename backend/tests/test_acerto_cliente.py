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
