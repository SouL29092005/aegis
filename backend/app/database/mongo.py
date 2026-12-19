from pymongo import ASCENDING, DESCENDING, AsyncMongoClient


class MongoStore:
    def __init__(self, uri: str, database_name: str) -> None:
        self._client = AsyncMongoClient(uri, serverSelectionTimeoutMS=2500)
        self.db = self._client[database_name]

    async def connect(self) -> None:
        await self._client.admin.command("ping")
        await self.db.users.create_index("user_id", unique=True)
        await self.db.events.create_index([("created_at", DESCENDING)])
        await self.db.events.create_index([("user_id", ASCENDING)])

    async def close(self) -> None:
        await self._client.close()
