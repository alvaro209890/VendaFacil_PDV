"""L05: cobrança aprovada sobrevive a falha de checkout e não cobra de novo."""
import mercadopago
from database import db


class _PointAprovada:
    def __init__(self):
        self.criacoes = 0

    def configurar_modo_pdv(self, device_id):
        return None

    def consultar_cobranca(self, order_id):
        return {
            'id': order_id,
            'status': 'processed',
            'transactions': {'payments': [{'id': 'PAY-L05', 'status': 'approved', 'amount': '2.00'}]},
        }

    def consultar_pagamento(self, payment_id):
        return {'id': payment_id, 'status': 'approved'}

    def criar_cobranca(self, *args, **kwargs):
        self.criacoes += 1
        return {'id': 'ORD-NOVA'}


def test_l05_cobranca_aprovada_nao_gera_segunda_venda(client, auth, monkeypatch):
    ponto = _PointAprovada()
    monkeypatch.setattr(mercadopago, '_cliente', lambda: ponto)
    db.salvar_config_maquininha({'habilitado': 1, 'device_id': 'POINT-L05', 'pix_integrado': 0}, 'agora')
    produto = client.post('/api/produtos', headers=auth, json={
        'nome': 'Item cobranca', 'preco_venda': 2, 'preco_custo': 1, 'estoque': 1,
        'codigo_barras': '7891000777001',
    })
    assert produto.status_code == 201, produto.text
    produto_id = produto.json()['produto']['id']
    consulta = client.get('/api/maquininha/cobranca/ORD-L05', headers=auth)
    assert consulta.status_code == 200, consulta.text
    assert consulta.json()['payment_id'] == 'PAY-L05'
    sem_estoque = client.post('/api/vendas/checkout', headers=auth, json={
        'itens': [{'produto_id': produto_id, 'quantidade': 2}],
        'forma_pagamento': 'credito',
        'pagamento': {'payment_id': 'PAY-L05'},
    })
    assert sem_estoque.status_code in (400, 409)
    outra = client.post('/api/maquininha/cobranca', headers=auth, json={'valor': 2, 'forma': 'credito'})
    assert outra.status_code == 409
    assert ponto.criacoes == 0
    primeira = client.post('/api/vendas/checkout', headers=auth, json={
        'itens': [{'produto_id': produto_id, 'quantidade': 1}],
        'forma_pagamento': 'credito',
        'pagamento': {'payment_id': 'PAY-L05'},
    })
    assert primeira.status_code == 201, primeira.text
    venda_id = primeira.json()['venda']['id']
    segunda = client.post('/api/vendas/checkout', headers=auth, json={
        'itens': [{'produto_id': produto_id, 'quantidade': 1}],
        'forma_pagamento': 'credito',
        'pagamento': {'payment_id': 'PAY-L05'},
    })
    assert segunda.status_code == 200
    assert segunda.json()['venda']['id'] == venda_id
    assert client.get(f'/api/produtos/{produto_id}', headers=auth).json()['produto']['estoque'] == 0


class _Point(_PointAprovada):
    def __init__(self, payment_id, valor, forma='debit_card'):
        super().__init__()
        self.order = {
            'status': 'processed',
            'config': {'payment_method': {'default_type': forma}, 'point': {'terminal_id': 'POINT-L05'}},
            'transactions': {'payments': [{'status': 'approved', 'amount': valor}]},
        }
        if payment_id:
            self.order['transactions']['payments'][0]['id'] = payment_id

    def consultar_cobranca(self, order_id):
        return {**self.order, 'id': order_id}


def _aprovar_e_perder_a_janela(client, auth, monkeypatch, ordem, *pagamento):
    """O cartão passa na Point e a tela fecha antes de registrar a venda (25/12/2026)."""
    ponto = _Point(*pagamento)
    monkeypatch.setattr(mercadopago, '_cliente', lambda: ponto)
    db.salvar_config_maquininha({'habilitado': 1, 'device_id': 'POINT-L05', 'pix_integrado': 0}, 'agora')
    consulta = client.get(f'/api/maquininha/cobranca/{ordem}', headers=auth)
    assert consulta.status_code == 200, consulta.text
    assert consulta.json()['pago'] is True
    return ponto


def _cobrar(client, auth, valor=45.5):
    return client.post('/api/maquininha/cobranca', headers=auth, json={'valor': valor, 'forma': 'credito'})


def _sem_venda(client, auth):
    return {c['pagamento']['payment_id']: c for c in
            client.get('/api/maquininha/cobrancas-sem-venda', headers=auth).json()['cobrancas']}


def test_recusa_entrega_a_cobranca_e_a_venda_fecha_sem_cobrar_de_novo(client, auth, monkeypatch):
    ponto = _aprovar_e_perder_a_janela(client, auth, monkeypatch, 'ORD-A', 'PAY-A', '45.50')
    recusa = _cobrar(client, auth)
    assert recusa.status_code == 409
    detalhe = recusa.json()['detail']
    assert detalhe['codigo'] == 'cobranca_sem_venda'
    assert 'aprovada sem venda' in detalhe['mensagem']
    cobranca = detalhe['cobranca']
    assert (cobranca['valor'], cobranca['forma'], cobranca['status']) == (45.5, 'debito', 'approved')
    assert cobranca['pagamento']['payment_id'] == 'PAY-A'
    assert cobranca['pagamento']['tipo_integracao'] == '1'

    produto = client.post('/api/produtos', headers=auth, json={
        'nome': 'Compra do cartao perdido', 'preco_venda': 45.5, 'preco_custo': 1, 'estoque': 1,
    }).json()['produto']
    venda = client.post('/api/vendas/checkout', headers=auth, json={
        'itens': [{'produto_id': produto['id'], 'quantidade': 1}],
        'forma_pagamento': cobranca['forma'], 'pagamento': cobranca['pagamento'],
    })
    assert venda.status_code == 201, venda.text
    assert ponto.criacoes == 0
    assert 'PAY-A' not in _sem_venda(client, auth)

    # Vinculada à venda, liberar não mexe nela, e o cartão volta a cobrar.
    repetida = client.post(f"/api/maquininha/cobrancas-sem-venda/{cobranca['id']}/liberar", headers=auth)
    assert repetida.json()['cobranca']['status'] == 'approved'
    assert db.venda_da_cobranca(1, 'PAY-A') == venda.json()['venda']['id']
    assert _cobrar(client, auth).status_code == 200
    assert ponto.criacoes == 1


def test_liberar_destrava_o_cartao_e_guarda_a_cobranca_para_conferir(client, auth, monkeypatch):
    from auth import _gerar_jwt
    ponto = _aprovar_e_perder_a_janela(client, auth, monkeypatch, 'ORD-B', 'PAY-B', '30.00', 'credit_card')
    cobranca = _cobrar(client, auth).json()['detail']['cobranca']
    rota = f"/api/maquininha/cobrancas-sem-venda/{cobranca['id']}/liberar"
    assert client.post(rota).status_code == 401
    intruso = {'Authorization': 'Bearer ' + _gerar_jwt({'sub': '999', 'exp': 9999999999})}
    assert client.post(rota, headers=intruso).status_code == 404
    assert client.get('/api/maquininha/cobrancas-sem-venda', headers=intruso).json() == {'cobrancas': []}
    assert _cobrar(client, auth).status_code == 409

    for _ in range(2):  # clique duplo ou resposta perdida
        liberada = client.post(rota, headers=auth)
        assert liberada.status_code == 200, liberada.text
        assert liberada.json()['cobranca']['status'] == 'conferida'
    assert _cobrar(client, auth).status_code == 200
    assert ponto.criacoes == 1
    assert _sem_venda(client, auth)['PAY-B']['valor'] == 30

    # Consultar a mesma order de novo não pode devolver a trava.
    client.get('/api/maquininha/cobranca/ORD-B', headers=auth)
    assert _sem_venda(client, auth)['PAY-B']['status'] == 'conferida'
    assert _cobrar(client, auth).status_code == 200


def test_aprovada_sem_identificador_nao_deixa_trava_impossivel_de_resolver(client, auth, monkeypatch):
    ponto = _aprovar_e_perder_a_janela(client, auth, monkeypatch, 'ORD-C', None, '10.00')
    assert '' not in _sem_venda(client, auth)
    assert _cobrar(client, auth).status_code == 200
    assert ponto.criacoes == 1


def test_comprovante_ilegivel_ainda_pode_ser_liberado(client, auth, monkeypatch):
    _aprovar_e_perder_a_janela(client, auth, monkeypatch, 'ORD-D', 'PAY-D', '7.00', 'desconhecida')
    with db._lock, db._conn:
        db._conn.execute("UPDATE cobrancas_maquininha SET comprovante = '{quebrado' WHERE payment_id = 'PAY-D'")
    cobranca = _cobrar(client, auth).json()['detail']['cobranca']
    assert cobranca['forma'] == ''
    assert cobranca['pagamento'] == {'payment_id': 'PAY-D'}
    client.post(f"/api/maquininha/cobrancas-sem-venda/{cobranca['id']}/liberar", headers=auth)
    assert _cobrar(client, auth).status_code == 200
