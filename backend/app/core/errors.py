from fastapi import HTTPException


def fail(field: str, message: str):
    """A validation error the form shows under the field."""
    raise HTTPException(422, {"fields": {field: message}, "message": message})
