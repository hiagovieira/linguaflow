from fastapi import WebSocket

connections = {}

async def websocket_endpoint(websocket: WebSocket, user_id: int):
    await websocket.accept()
    connections[user_id] = websocket

    try:
        while True:
            data = await websocket.receive_json()

            to = data["to"]
            message = data["message"]

            if to in connections:
                await connections[to].send_json({
                    "from": user_id,
                    "message": message
                })

    except:
        connections.pop(user_id, None)