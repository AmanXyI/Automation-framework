from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from services.test_runner import register_ws, unregister_ws

router = APIRouter()


@router.websocket("/ws/execution/{execution_id}")
async def execution_ws(execution_id: int, websocket: WebSocket):
    await websocket.accept()
    register_ws(execution_id, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        pass
    finally:
        unregister_ws(execution_id, websocket)
