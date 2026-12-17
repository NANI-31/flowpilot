from copy import deepcopy


class InMemoryCursor:
    """Async cursor double supporting sort and to_list."""

    def __init__(self, items: list[dict]):
        self._items = list(items)

    def sort(self, key: str, direction: int):
        """Sort documents ascending (1) or descending (-1) by a field."""
        self._items.sort(key=lambda doc: doc.get(key), reverse=(direction == -1))
        return self

    async def to_list(self, length: int = 100) -> list[dict]:
        """Return up to length copied documents."""
        return [deepcopy(item) for item in self._items[:length]]


class InMemoryCollection:
    """Minimal async MongoDB collection double for deterministic offline evals."""

    def __init__(self):
        self.docs: list[dict] = []

    def _matches(self, doc: dict, query: dict) -> bool:
        """Check whether all exact key/value pairs in query match doc."""
        return all(doc.get(key) == val for key, val in query.items())

    async def find_one(self, query: dict) -> dict | None:
        """Return the first matching document copy or None."""
        for doc in self.docs:
            if self._matches(doc, query):
                return deepcopy(doc)
        return None

    def find(self, query: dict) -> InMemoryCursor:
        """Return a sortable cursor over matching documents."""
        return InMemoryCursor([doc for doc in self.docs if self._matches(doc, query)])

    async def insert_one(self, doc: dict) -> dict:
        """Insert a single document copy."""
        self.docs.append(deepcopy(doc))
        return doc

    async def insert_many(self, docs: list[dict]) -> list[dict]:
        """Insert multiple document copies."""
        for doc in docs:
            self.docs.append(deepcopy(doc))
        return docs

    async def update_one(self, query: dict, update: dict) -> None:
        """Apply $set updates to the first matching document."""
        for doc in self.docs:
            if self._matches(doc, query):
                if "$set" in update:
                    for key, val in update["$set"].items():
                        doc[key] = deepcopy(val)
                return

    async def count_documents(self, query: dict) -> int:
        """Count matching documents in the collection."""
        return sum(1 for doc in self.docs if self._matches(doc, query))


class InMemoryDatabase:
    """Minimal dict-indexed async MongoDB database double."""

    def __init__(self):
        self._collections: dict[str, InMemoryCollection] = {}

    def __getitem__(self, name: str) -> InMemoryCollection:
        if name not in self._collections:
            self._collections[name] = InMemoryCollection()
        return self._collections[name]
