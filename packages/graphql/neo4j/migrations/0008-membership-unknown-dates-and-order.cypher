// A null membership date now means unknown, so whether it is ongoing moves to is_current. order ranks a member's memberships from earliest, for dates that are unknown.

MATCH (membership:Membership) WHERE membership.is_current IS NULL
SET membership.is_current = membership.end_date IS NULL;

MATCH (member)-[:HELD]->(membership:Membership)
WITH member, membership ORDER BY membership.end_date, membership.start_date, membership.created_at
WITH member, collect(membership) AS memberships
WHERE all(m IN memberships WHERE m.order IS NULL)
UNWIND range(0, size(memberships) - 1) AS index
WITH memberships[index] AS membership, index
SET membership.order = index + 1;
