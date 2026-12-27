package pulse;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class RuleTest {
  @Test
  void thresholds() {
    for (Rule r : Rule.values()) {
      assertTrue(r.bad(r.trigger));
      assertTrue(r.good(r.clear));
      double middle = (r.trigger + r.clear) / 2;
      assertFalse(r.bad(middle));
      assertFalse(r.good(middle));
    }
  }

  @Test
  void invalidUnitRange() {
    assertThrows(
        org.springframework.web.server.ResponseStatusException.class,
        () ->
            Pulse.number(
                new com.fasterxml.jackson.databind.ObjectMapper().createObjectNode().put("lat", 91),
                "lat",
                -90,
                90));
  }

  @Test
  void consecutiveSamplesAndGaps() {
    var json = new com.fasterxml.jackson.databind.ObjectMapper();
    for (Rule r : Rule.values()) {
      var data = new java.util.ArrayList<com.fasterxml.jackson.databind.JsonNode>();
      for (int i = 0; i < 5; i++)
        data.add(json.createObjectNode().put("ts", 20 - i * 2).put(r.sensor, r.trigger));
      assertEquals(0, r.confirm(data.subList(0, 2)));
      assertEquals(3, r.confirm(data.subList(0, 3)));
      data.set(1, json.createObjectNode().put("ts", 18).put(r.sensor, r.clear));
      assertEquals(0, r.confirm(data));
      for (int i = 0; i < 5; i++)
        data.set(i, json.createObjectNode().put("ts", 20 - i * 2).put(r.sensor, r.clear));
      assertEquals(0, r.confirm(data.subList(0, 4)));
      assertEquals(-5, r.confirm(data));
      data.set(4, json.createObjectNode().put("ts", 9).put(r.sensor, r.clear));
      assertEquals(0, r.confirm(data));
    }
  }
}
