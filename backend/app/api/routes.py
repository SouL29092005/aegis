from fastapi import APIRouter, Depends, HTTPException, Request, status
from app.core.crypto import BiometricCipher
def get_runtime(request: Request):
    if request.app.state.store is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database is unavailable.")
    if request.app.state.pipeline is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Face models are unavailable; download model weights.")
    return request.app.state.store, request.app.state.pipeline


def get_cipher(settings: Settings = Depends(get_settings)) -> BiometricCipher:
    try:
        return BiometricCipher(settings)
    except RuntimeError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


