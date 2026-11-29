"""Senha própria do painel do dono (Dashboard e Relatórios).

O app fica logado por 30 dias com a conta da loja; estes números são do dono.
A senha do painel é separada, com hash em config_loja e sessão curta.
"""
import pytest


@pytest.fixture()
def painel_limpo():
    """Garante que o teste comece e termine sem senha de painel configurada."""
    from database import db

    db.set_dashboard_senha("", "")
    yield
    db.set_dashboard_senha("", "")


def test_sem_senha_o_painel_continua_aberto(client, auth, painel_limpo):
    assert client.get("/api/dashboard", headers=auth).status_code == 200
    status = client.get("/api/auth/painel/status", headers=auth)
    assert status.status_code == 200
    assert status.json() == {"protegido": False, "liberado": True, "expira_em": None}


def test_configurar_senha_e_exigir_token_curto(client, auth, painel_limpo):
    senha = "Curitiba#Cerrado-4827"
    r = client.put("/api/auth/painel/senha", headers=auth, json={"senha": senha})
    assert r.status_code == 200, r.text
    assert r.json()["protegido"] is True

    # Sem sessão do painel, nem Dashboard nem Relatórios.
    for rota in ("/api/dashboard", "/api/relatorios/vendas", "/api/relatorios/fiscal"):
        resposta = client.get(rota, headers=auth)
        assert resposta.status_code == 403, (rota, resposta.text)
        assert resposta.json()["detail"]["codigo"] == "painel_senha_necessaria"

    # O status sabe que está protegido e fechado.
    status = client.get("/api/auth/painel/status", headers=auth).json()
    assert status["protegido"] is True
    assert status["liberado"] is False

    # Senha errada não entra.
    errada = client.post("/api/auth/painel/entrar", headers=auth, json={"senha": "senha-errada-123"})
    assert errada.status_code == 401

    # Senha certa devolve token curto.
    entrada = client.post("/api/auth/painel/entrar", headers=auth, json={"senha": senha})
    assert entrada.status_code == 200, entrada.text
    dados = entrada.json()
    assert dados["token"]
    assert dados["minutos"] == 10
    assert dados["expira_em"] > 0

    cabecalhos = {**auth, "X-Painel-Token": dados["token"]}
    assert client.get("/api/dashboard", headers=cabecalhos).status_code == 200
    assert client.get("/api/relatorios/vendas", headers=cabecalhos).status_code == 200
    assert client.get("/api/relatorios/fiscal", headers=cabecalhos).status_code == 200

    status = client.get("/api/auth/painel/status", headers=cabecalhos).json()
    assert status["liberado"] is True
    assert status["expira_em"] == dados["expira_em"]


def test_senha_do_painel_nao_pode_ser_fraca(client, auth, painel_limpo):
    for fraca in ("curta", "1234567890", "vendafacil"):
        r = client.put("/api/auth/painel/senha", headers=auth, json={"senha": fraca})
        assert r.status_code == 400, (fraca, r.text)


def test_trocar_senha_exige_senha_atual(client, auth, painel_limpo):
    original = "Curitiba#Cerrado-4827"
    assert client.put("/api/auth/painel/senha", headers=auth, json={"senha": original}).status_code == 200

    # Sem a atual e sem sessão do painel: barra.
    sem_autorizacao = client.put(
        "/api/auth/painel/senha", headers=auth, json={"senha": "Outra#Senha-9911"}
    )
    assert sem_autorizacao.status_code == 403

    # Com a atual: troca.
    troca = client.put(
        "/api/auth/painel/senha",
        headers=auth,
        json={"senha": "Outra#Senha-9911", "senha_atual": original},
    )
    assert troca.status_code == 200, troca.text

    assert client.post(
        "/api/auth/painel/entrar", headers=auth, json={"senha": original}
    ).status_code == 401
    assert client.post(
        "/api/auth/painel/entrar", headers=auth, json={"senha": "Outra#Senha-9911"}
    ).status_code == 200
