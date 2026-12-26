"""Time-sensitive sensors update locally every minute."""

from datetime import datetime

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity
from homeassistant.core import callback
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import PARIS


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities(
        CinemaSensor(entry.runtime_data, code, theater, key)
        for code, theater in entry.options["theaters"].items()
        for key in ("movies", "remaining", "next_movie", "next_time", "updated")
    )


class CinemaSensor(CoordinatorEntity, SensorEntity):
    _attr_has_entity_name = True
    _unrecorded_attributes = frozenset({"days"})

    def __init__(self, coordinator, code, theater, key):
        super().__init__(coordinator)
        self.code = code
        self.key = key
        self._attr_translation_key = key
        self._attr_unique_id = f"{code}_{key}"
        self.theater = theater
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, code)},
            name=theater["name"],
            manufacturer="AlloCiné",
            model=theater["city"],
            configuration_url=f"https://www.allocine.fr/seance/salle_gen_csalle={code}.html",
        )
        if key in ("next_time", "updated"):
            self._attr_device_class = SensorDeviceClass.TIMESTAMP

    @callback
    def _tick(self, now):
        self.async_write_ha_state()

    async def async_added_to_hass(self):
        await super().async_added_to_hass()
        if self.key != "updated":
            self.async_on_remove(async_track_time_change(self.hass, self._tick, second=0))

    @property
    def available(self):
        return super().available and self.code in self.coordinator.data

    @property
    def extra_state_attributes(self):
        if self.key == "movies" and self.available:
            return {
                "cinema_code": self.code,
                "cinema_name": self.theater["name"],
                "days": self.coordinator.data[self.code]["days"],
            }
        return None

    @property
    def native_value(self):
        if not self.available:
            return None
        record = self.coordinator.data[self.code]
        if self.key == "updated":
            return record["updated"]
        now = datetime.now(PARIS)
        today = str(now.date())
        if self.key == "movies":
            return len(record["days"].get(today, []))
        upcoming = sorted(
            (day, t[0], f["title"])
            for day, films in record["days"].items()
            for f in films
            for t in f["times"]
            if (day, t[0]) >= (today, now.strftime("%H:%M"))
        )
        if self.key == "remaining":
            return sum(d == today for d, _, _ in upcoming)
        if not upcoming:
            return None
        day, time, title = upcoming[0]
        if self.key == "next_movie":
            return title[:255]
        return datetime.fromisoformat(day + "T" + time).replace(tzinfo=PARIS)
