# Teste HTTPS no Telefone

Este projeto ja esta preparado para funcionar melhor em uma URL segura de teste.

## Objetivo

Abrir o frontend em `https://` no telefone e apontar a API/WebSocket para uma URL HTTPS/WSS segura tambem.

## Estrategia recomendada

Usar dois tunels HTTPS temporarios:

- um para o frontend React na porta `3000`
- outro para o backend FastAPI na porta `8000`

Isso permite:

- liberar camera e microfone no celular
- usar `wss://` no websocket
- validar chamada de video com TURN/STUN

## 1. Inicie o backend

No backend:

```powershell
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Se o comando acima falhar por falta de websocket, instale uma destas opcoes:

```powershell
python -m pip install "uvicorn[standard]"
```

ou

```powershell
python -m pip install websockets
```

## 2. Gere um tunel HTTPS para o backend

Em outro terminal:

```powershell
cloudflared tunnel --url http://localhost:8000
```

Anote a URL HTTPS gerada, por exemplo:

```text
https://abc123.trycloudflare.com
```

Essa sera a URL da API e do WebSocket.

## 3. Configure o frontend para usar o backend seguro

Copie o arquivo de exemplo:

`frontend/.env.mobile-test.example`

para:

`frontend/.env`

e troque os valores pelos do tunel do backend:

```env
REACT_APP_API="https://abc123.trycloudflare.com"
REACT_APP_WS="wss://abc123.trycloudflare.com"
```

## 4. Inicie o frontend

No frontend:

```powershell
npm start
```

## 5. Gere um tunel HTTPS para o frontend

Em outro terminal:

```powershell
cloudflared tunnel --url http://localhost:3000
```

Anote a URL HTTPS gerada para o frontend, por exemplo:

```text
https://xyz987.trycloudflare.com
```

## 6. Teste no telefone

No telefone:

- abra a URL HTTPS do frontend
- faca login
- abra o chat
- envie a chamada
- aceite do outro lado

## 7. O que deve acontecer

- a pagina abre em `https://`
- o navegador do telefone libera camera e microfone
- o chat continua funcionando
- a chamada abre para os dois lados apos o aceite
- o WebRTC usa STUN + TURN

## Observacoes importantes

- As URLs do `trycloudflare` mudam a cada execucao.
- Sempre que a URL do backend mudar, atualize o `frontend/.env` e reinicie o frontend.
- Para testes mais estaveis, o ideal depois e usar um subdominio fixo para frontend e outro para backend.
