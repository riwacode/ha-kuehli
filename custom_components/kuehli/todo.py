"""Eigener Einkaufszettel, wenn keine vorhandene Liste gewählt ist."""
from __future__ import annotations

from uuid import uuid4

from homeassistant.components.todo import TodoItem, TodoItemStatus, TodoListEntity, TodoListEntityFeature
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .runtime import SIGNAL, KuehliConfigEntry, KuehliRuntime


async def async_setup_entry(hass: HomeAssistant, entry: KuehliConfigEntry, add: AddConfigEntryEntitiesCallback) -> None:
    add([ShoppingList(entry.runtime_data)])


class ShoppingList(TodoListEntity):
    _attr_has_entity_name = True
    _attr_translation_key = "list"
    _attr_should_poll = False
    _attr_icon = "mdi:cart-outline"
    _attr_supported_features = (
        TodoListEntityFeature.CREATE_TODO_ITEM | TodoListEntityFeature.UPDATE_TODO_ITEM
        | TodoListEntityFeature.DELETE_TODO_ITEM | TodoListEntityFeature.MOVE_TODO_ITEM
        | TodoListEntityFeature.SET_DESCRIPTION_ON_ITEM
    )

    def __init__(self, runtime: KuehliRuntime) -> None:
        self._rt = runtime
        self._attr_device_info = runtime.device
        self._attr_unique_id = f"{runtime.entry.entry_id}_list"
        self._show()

    @property
    def _items(self) -> list[dict]:
        return self._rt.pantry.data["todo"]

    @callback
    def _show(self) -> None:
        self._attr_todo_items = [
            TodoItem(uid=i["uid"], summary=i["summary"], status=TodoItemStatus(i["status"]), description=i.get("description"))
            for i in self._items]

    async def async_added_to_hass(self) -> None:
        @callback
        def update() -> None:
            self._show()
            self.async_write_ha_state()

        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL, update))

    async def async_create_todo_item(self, item: TodoItem) -> None:
        self._items.append({"uid": uuid4().hex, "summary": item.summary, "description": item.description,
                            "status": TodoItemStatus(item.status or "needs_action").value})
        self._rt.changed()

    async def async_update_todo_item(self, item: TodoItem) -> None:
        for i in self._items:
            if i["uid"] == item.uid:
                i.update(summary=item.summary, description=item.description, status=TodoItemStatus(item.status).value)
        self._rt.changed()

    async def async_delete_todo_items(self, uids: list[str]) -> None:
        self._items[:] = [i for i in self._items if i["uid"] not in uids]
        self._rt.changed()

    async def async_move_todo_item(self, uid: str, previous_uid: str | None = None) -> None:
        item = next(i for i in self._items if i["uid"] == uid)
        self._items.remove(item)
        at = next((n + 1 for n, i in enumerate(self._items) if i["uid"] == previous_uid), 0)
        self._items.insert(at, item)
        self._rt.changed()
