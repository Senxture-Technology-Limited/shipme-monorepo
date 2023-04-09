

export const zoneService = {
  getZoneMap,
};

const _ZONE_MAP = {
  "ups": {
    "import": {
      1: "Zone 1",
      2: "Zone 2",
      3: "Zone 3",
      4: "Zone 4",
      5: "Zone 5",
      6: "Zone 6",
      7: "Zone 7",
      8: "Zone 8",
      9: "Zone 9",
    },
    "export": {
      1: "Zone 1",
      2: "Zone 2",
      3: "Zone 3",
      4: "Zone 4",
      5: "Zone 5",
      6: "Zone 6",
      7: "Zone 7",
      8: "Zone 8",
      9: "Zone 9",
    },
  }
}

function getZoneMap(vendor, delivery_type) {
  let zoneMap = _ZONE_MAP[vendor] || {}
  zoneMap = zoneMap[delivery_type] || {}
  return zoneMap
}
