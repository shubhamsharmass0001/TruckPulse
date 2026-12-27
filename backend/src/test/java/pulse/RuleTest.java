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
}
