// Organizations gain a publish status, and every existing one stays public. Post dates are dropped.

MATCH (organization:Organization) WHERE organization.publish_status IS NULL
SET organization.publish_status = 'PUBLISHED';

MATCH (post:Post) WHERE post.start_date IS NOT NULL OR post.end_date IS NOT NULL
REMOVE post.start_date, post.end_date;
