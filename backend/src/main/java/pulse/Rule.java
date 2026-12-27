package pulse;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;

enum Rule {
  TEMP("Overheating", "coolant", "°C", 105, 98),
  OIL("Oil pressure", "oil", "bar", 1.5, 2),
  BAT("Battery", "battery", "V", 23, 24);
  final String label, sensor, unit, limit;
  final double trigger, clear;

  Rule(String label, String sensor, String unit, double trigger, double clear) {
    this.label = label;
    this.sensor = sensor;
    this.unit = unit;
    this.trigger = trigger;
    this.clear = clear;
    limit = (trigger > clear ? "≥ " : "≤ ") + trigger + " " + unit;
  }

  boolean bad(double x) {
    return trigger > clear ? x >= trigger : x <= trigger;
  }

  boolean good(double x) {
    return trigger > clear ? x <= clear : x >= clear;
  }

  // Newest first. A broken sequence can neither raise nor clear a fault.
  int confirm(List<JsonNode> readings) {
    if (readings.isEmpty()) return 0;
    boolean high = bad(readings.getFirst().path(sensor).asDouble());
    int need = high ? 3 : 5;
    if (readings.size() < need) return 0;
    for (int i = 0; i < need; i++) {
      JsonNode row = readings.get(i);
      if (!row.path(sensor).isNumber()) return 0;
      double value = row.get(sensor).asDouble();
      if (high ? !bad(value) : !good(value)) return 0;
      if (i > 0) {
        long gap = readings.get(i - 1).get("ts").asLong() - row.get("ts").asLong();
        if (gap < 1 || gap > 4) return 0;
      }
    }
    return high ? need : -need;
  }
}
