package pulse;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;
import java.util.Map;

/** Dispatcher fleet numbers can change independently of stored Traccar device keys. */
final class TruckIds {
  private TruckIds() {}

  static String device(String id) {
    return id != null && id.startsWith("DT-") ? "TP-" + id.substring(3) : id;
  }

  static String number(String id) {
    return id != null && id.startsWith("TP-") ? "DT-" + id.substring(3) : id;
  }

  static JsonNode state(JsonNode state) {
    for (String collection : List.of("fleet", "tickets", "visits")) {
      for (JsonNode row : state.path(collection)) {
        ((ObjectNode) row).put("id", number(row.required("id").asText()));
      }
    }
    return state;
  }

  static List<Map<String, Object>> report(List<Map<String, Object>> rows) {
    for (var row : rows) row.put("id", number((String) row.get("id")));
    return rows;
  }
}
