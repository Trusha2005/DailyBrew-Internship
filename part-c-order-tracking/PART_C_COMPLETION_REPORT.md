# Part C completion report

The protected React support workspace implements the original three lookup methods, editable replies, and both required alert types. SQLite is the assignment bonus.

| Area | Verified result |
|---|---|
| Seed preservation | Four original orders and two tickets retained. The generator produces 1,000 synthetic orders, 300 customers, and 200 tickets. |
| Database | Customers, orders, and support tickets have validated constraints and relationships. Phones are text and order values are integer rupees. Integrity and foreign-key validation passed. |
| Lookup | Phone, order ID, and AWB resolve to the same original example customer and show the full history newest first. Matched and latest orders are shown separately. |
| Support | Packed, shipped, delivered, returned, and missing-order reply behavior covered by tests. The browser exercised editable copy and reset. Closing/reopening changes the SQLite ticket status. |
| Alerts | Demo snapshot: 30 delayed shipments, 31 flagged customers, 18 high-priority records, and one shipped order with an unknown shipment date. Exactly seven days is outside the threshold. A close/reopen check in a database copy removed and restored a customer flag. |
| Scaling | On 100,000 synthetic orders, mean indexed phone, order ID, AWB, and history lookups were 0.1401, 0.1346, 0.1415, and 0.1461 ms. The equivalent scan-only means were 1.0366, 14.8065, 15.2647, and 14.8819 ms. |

SQLite uses primary keys for phone and order ID, a unique non-empty AWB index, and a composite index for ordered customer history. The shipment range uses the status and shipment-date index. Customer flags group by phone using the ticket index. The benchmark was warmed single-process SQL in temporary databases. It excluded HTTP and authentication overhead. See the [test report](../docs/FINAL_TEST_REPORT.md) for commands and [Part C guide](README.md) for schemas and query plans.

The dashboard uses synthetic data and saved events. Unknown dates remain unavailable, and suggested replies require staff review and manual delivery. No live courier or messaging integration was used.
