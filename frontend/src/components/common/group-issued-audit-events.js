// These document views build issuance entries from current line totals, not
// transaction records. Present those totals together without rewriting history.
export function groupIssuedAuditEvents(events = []) {
  const issued = events.filter(event => event.action === 'ISSUED');
  if (issued.length < 2) return events;
  const latest = issued.reduce((current, event) =>
    Date.parse(event.sortTime || '') > Date.parse(current.sortTime || '') ? event : current,
  issued[0]);
  const summary = {
    ...latest,
    id: 'issued-materials-summary',
    title: `Stock Picked & Issued (${issued.length} Materials)`,
    description: '',
    fields: issued.flatMap(event => event.fields?.length
      ? [{ label: event.title, value: event.description || '' }, ...event.fields]
      : [{ label: event.title.replace(/^Stock Picked & Issued\s*/, ''), value: event.description || '' }]),
  };
  let inserted = false;
  return events.flatMap(event => {
    if (event.action !== 'ISSUED') return [event];
    if (inserted) return [];
    inserted = true;
    return [summary];
  });
}
