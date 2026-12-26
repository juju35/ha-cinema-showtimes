async def async_get_config_entry_diagnostics(hass, entry):
    return {
        "count": len(entry.options["theaters"]),
        "interval": entry.options["interval"],
        "bobine": entry.options["bobine"],
        "online": len(entry.runtime_data.data or {}),
    }
