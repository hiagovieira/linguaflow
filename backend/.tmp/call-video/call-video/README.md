# Call Video

Aplicacao basica de teste para chamadas de video e audio em navegador.

## O que ela faz

- usa Python `FastAPI` para servir a interface e manter a sinalizacao WebSocket
- usa WebRTC no navegador para enviar audio e video
- busca `iceServers` do backend em nuvem `https://lingua.englishmasters.net:8000` via `/login` e `/rtc/ice-config`
- usa credenciais fixas `igor` / `1234` apenas no servidor desta pasta
- recebe do backend remoto as credenciais TURN para `turn:lingua.englishmasters.net:3478`
- se a camera falhar ao iniciar, a sala entra mesmo assim em modo audio-only

## Como rodar

Suba apenas a app de teste:

```bash
python call-video/run_dev.py
```

Ou manualmente:

```bash
cd call-video
pip install -r requirements.txt
python -m uvicorn app:app --host 127.0.0.1 --port 8010 --reload
```

Abra:

```text
http://127.0.0.1:8010
```

## Observacoes

- em `localhost`, a maioria dos navegadores permite microfone sem HTTPS
- para testar entre duas pessoas, ambas devem entrar na mesma sala
- por padrao a app aponta para `https://lingua.englishmasters.net:8000`
- `BACKEND_VERIFY_SSL=false` fica habilitado por padrao neste teste porque o certificado desse host nao validou nesta maquina
- a aplicacao nao altera nada em `backend/`; ela apenas consome o backend remoto
