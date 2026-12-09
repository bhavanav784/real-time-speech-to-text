class ServiceError(Exception):
    """An error we raise on purpose; main.py turns it into a JSON response."""

    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
