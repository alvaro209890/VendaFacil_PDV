"""Testa o throttle de revalidação da licença (sem rede)."""
from datetime import datetime, timedelta, timezone

import conta


def _iso(horas_atras: float) -> str:
    return (datetime.now(timezone.utc) - timedelta(hours=horas_atras)).isoformat()


def test_cache_saudavel():
    assert conta._cache_saudavel({"ativo": True, "licenca_expira_em": None})
    assert not conta._cache_saudavel({"ativo": False})
    assert not conta._cache_saudavel({"ativo": True, "licenca_expira_em": _iso(48)})  # vencida


def test_precisa_revalidar_throttle():
    # saudável e validado há pouco → NÃO revalida (login instantâneo)
    assert conta._precisa_revalidar({"ativo": True, "validado_em": _iso(1)}) is False
    # saudável mas validado há muito tempo → revalida
    assert conta._precisa_revalidar({"ativo": True, "validado_em": _iso(20)}) is True
    # bloqueada → revalida sempre (para o desbloqueio aplicar ao reconectar)
    assert conta._precisa_revalidar({"ativo": False, "validado_em": _iso(0.1)}) is True


def test_status_usa_cache_sem_chamar_rede(monkeypatch):
    # Liga o controle de licença e injeta um cache saudável e recente.
    monkeypatch.setattr(conta, "PAINEL_URL", "http://painel.exemplo")
    monkeypatch.setattr(conta, "_load", lambda: {
        "ativo": True, "licenca_expira_em": None, "validado_em": _iso(1),
        "nome_loja": "Loja", "token": "t",
    })
    chamadas = []
    def _spy():
        chamadas.append(1)
        return None
    monkeypatch.setattr(conta, "revalidar", _spy)
    st = conta.status()
    assert st["bloqueado"] is False
    assert chamadas == []  # cache saudável e recente → não tocou na rede


def _vender(client, headers):
    produto = client.post('/api/produtos', json={
        'nome': 'Item licenca', 'preco_venda': 2, 'preco_custo': 1, 'estoque': 5,
        'codigo_barras': '',
    }, headers=headers)
    assert produto.status_code == 201, produto.text
    venda = client.post('/api/vendas/checkout', headers=headers, json={
        'itens': [{'produto_id': produto.json()['produto']['id'], 'quantidade': 1}],
        'forma_pagamento': 'dinheiro',
    })
    return venda


def test_l01_modo_local_vende_sem_rede(client, auth, monkeypatch):
    import urllib.error
    monkeypatch.setattr(conta, 'PAINEL_URL', '')
    def rede(*_a, **_k):
        raise urllib.error.URLError('sem rede')
    monkeypatch.setattr(conta, '_http', rede)
    assert conta.status()['bloqueado'] is False
    venda = _vender(client, auth)
    assert venda.status_code == 201, venda.text


def test_l02_painel_fora_vende_na_carencia(client, auth, monkeypatch):
    import urllib.error
    monkeypatch.setattr(conta, 'PAINEL_URL', 'http://painel.exemplo')
    monkeypatch.setattr(conta, '_load', lambda: {
        'ativo': True, 'licenca_expira_em': None, 'validado_em': _iso(48),
        'nome_loja': 'Loja', 'token': 't', 'login': 'teste',
    })
    def rede(*_a, **_k):
        raise urllib.error.URLError('painel fora')
    monkeypatch.setattr(conta, '_http', rede)
    assert conta.status()['bloqueado'] is False
    login = client.post('/api/auth/login', json={'usuario': 'teste', 'senha': 'Loja@2026xy'})
    assert login.status_code == 200, login.text
    venda = _vender(client, {'Authorization': 'Bearer ' + login.json()['token']})
    assert venda.status_code == 201, venda.text


def test_l05_painel_fora_do_ar_31_dias_nao_para_a_loja(client, auth, monkeypatch):
    """25/12/2026: painel fora desde 02/12 travaria a venda em 01/01 com 30 dias."""
    monkeypatch.setattr(conta, 'PAINEL_URL', 'http://painel.exemplo')
    cache = {'ativo': True, 'licenca_expira_em': None, 'nome_loja': 'Loja', 'token': 't', 'login': 'teste'}
    monkeypatch.setattr(conta, '_load', lambda: dict(cache))

    cache['validado_em'] = _iso(31 * 24 + 1)
    assert _vender(client, auth).status_code == 201
    cache['validado_em'] = _iso(61 * 24 + 1)  # a carência continua tendo fim
    recusa = _vender(client, auth)
    assert recusa.status_code == 403
    assert 'Sem validação' in recusa.json()['detail']

    # A folga é só para falta de contato: bloqueio e vencimento seguem travando na hora.
    cache['validado_em'] = _iso(1)
    cache['ativo'] = False
    assert _vender(client, auth).status_code == 403
    cache.update(ativo=True, licenca_expira_em=_iso(1))
    assert _vender(client, auth).status_code == 403


def test_l04_painel_fora_nao_atrasa_checkout(client, auth, monkeypatch):
    import time
    import urllib.error
    from pathlib import Path
    vendas = (Path(__file__).resolve().parents[1] / 'vendas.py').read_text(encoding='utf-8')
    assert 'sync_client' not in vendas
    assert 'enviar_pendentes' not in vendas
    monkeypatch.setattr(conta, 'PAINEL_URL', 'http://painel.exemplo')
    monkeypatch.setattr(conta, '_load', lambda: {
        'ativo': True, 'licenca_expira_em': None, 'validado_em': _iso(20),
        'nome_loja': 'Loja', 'token': 't', 'login': 'teste',
    })
    def rede_lenta(*_a, **_k):
        time.sleep(2)
        raise urllib.error.URLError('painel fora')
    monkeypatch.setattr(conta, '_http', rede_lenta)
    inicio = time.perf_counter()
    venda = _vender(client, auth)
    gasto = time.perf_counter() - inicio
    assert venda.status_code == 201, venda.text
    assert gasto < 1, f'checkout esperou a rede: {gasto:.2f}s'
