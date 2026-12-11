test.each([0, -1, 1.5, "2", null, {}, Number.MAX_SAFE_INTEGER + 1])(
  "rejects a malformed ticket count: %p", (tickets) => {
    const { parseTicketCount } = require("../../dist/server/ticket-count");
    expect(parseTicketCount({ tickets })).toBeNull();
  },
);

test.each([1, 2])("accepts a positive whole ticket count: %p", (tickets) => {
  const { parseTicketCount } = require("../../dist/server/ticket-count");
  expect(parseTicketCount({ tickets })).toBe(tickets);
});
