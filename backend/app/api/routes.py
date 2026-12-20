from fastapi import APIRouter, Depends, HTTPException, Request, status
def get_runtime(request: Request):
    if request.app.state.store is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Database is unavailable.")
    if request.app.state.pipeline is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Face models are unavailable; download model weights.")
    return request.app.state.store, request.app.state.pipeline
