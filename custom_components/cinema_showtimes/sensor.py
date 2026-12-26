"""What is on in each cinema. The ones that depend on the time are counted again every minute."""

from __future__ import annotations

from datetime import datetime

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN, ZONE
from .coordinator import CinemaConfigEntry, CinemaCoordinator

KEYS = ("movies", "remaining", "next_movie", "next_time", "updated")


async def async_setup_entry(
    hass: HomeAssistant, entry: CinemaConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Five sensors by cinema."""
    coordinator = entry.runtime_data
    async_add_entities(CinemaSensor(coordinator, code, key) for code in coordinator.theaters for key in KEYS)


class CinemaSensor(CoordinatorEntity[CinemaCoordinator], SensorEntity):
    """A sensor of a cinema."""

    _attr_has_entity_name = True

    def __init__(self, coordinator: CinemaCoordinator, code: str, key: str) -> None:
        super().__init__(coordinator)
        self.code = code
        self.key = key
        theater = coordinator.theaters[code]
        self._attr_translation_key = key
        self._attr_unique_id = f"{code}_{key}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, code)},
            name=theater["name"],
            manufacturer="AlloCiné",
            model=theater["city"],
            entry_type=DeviceEntryType.SERVICE,
            configuration_url=f"https://www.allocine.fr/seance/salle_gen_csalle={code}.html",
        )
        if key in ("next_time", "updated"):
            self._attr_device_class = SensorDeviceClass.TIMESTAMP

    @callback
    def _tick(self, _now: datetime) -> None:
        self.async_write_ha_state()

    async def async_added_to_hass(self) -> None:
        """Follow the clock."""
        await super().async_added_to_hass()
        if self.key != "updated":
            self.async_on_remove(async_track_time_change(self.hass, self._tick, second=0))

    @property
    def available(self) -> bool:
        """Is something known of this cinema?"""
        return super().available and self.code in self.coordinator.data

    @property
    def native_value(self) -> int | str | datetime | None:
        """The value now."""
        if not self.available:
            return None
        record = self.coordinator.data[self.code]
        if self.key == "updated":
            return record["updated"]
        now = datetime.now(ZONE)
        today = str(now.date())
        if self.key in ("movies", "remaining") and today not in record["days"]:
            # That day could not be read: not the same as nothing on.
            return None
        if self.key == "movies":
            return len(record["days"][today])
        minute = now.replace(second=0, microsecond=0)
        if self.key == "remaining":
            # The day of a cinema: its listing, up to the showings after midnight.
            listed = [show["start"] for film in record["days"][today] for show in film["shows"]]
            return sum(datetime.fromisoformat(start) >= minute for start in listed)
        start, title = next(((s, t) for s, t in self.coordinator.showings(self.code) if s >= minute), (None, None))
        if self.key == "next_movie":
            return title[:255] if title else None
        return start
