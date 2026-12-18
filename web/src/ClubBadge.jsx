import React, { useEffect, useState } from 'react';
import { assetUrl } from './asset-url';
import {
  clubBadgeColor,
  clubBadgeInitials,
  normalizeClubBadgeSize,
  resolveOfficialCrest,
  shouldShowOfficialCrest,
  USE_OFFICIAL_CREST,
} from './club-badge-logic';

let cataloguePromise;
function loadCatalogue() {
  if (!cataloguePromise) {
    cataloguePromise = fetch(assetUrl('/data/media-catalog.json'))
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null);
  }
  return cataloguePromise;
}

export default function ClubBadge({
  clubId,
  name = 'Unknown club',
  size = 24,
  nameAdjacent = false,
  media,
}) {
  const [catalogue, setCatalogue] = useState(media ?? null);
  const [failed, setFailed] = useState(false);
  const badgeSize = normalizeClubBadgeSize(size);

  useEffect(() => {
    setCatalogue(media ?? null);
    setFailed(false);
  }, [media]);

  useEffect(() => {
    if (!USE_OFFICIAL_CREST || media) return;
    let active = true;
    loadCatalogue().then((payload) => {
      if (active) setCatalogue(payload);
    });
    return () => {
      active = false;
    };
  }, [media]);

  const crest = resolveOfficialCrest(clubId, catalogue, USE_OFFICIAL_CREST);
  const showCrest = shouldShowOfficialCrest(crest, failed, USE_OFFICIAL_CREST);
  const initials = clubBadgeInitials(name);

  return (
    <span
      className={`club-badge club-badge--${badgeSize}`}
      style={{ '--club-badge-color': clubBadgeColor(clubId) }}
      role={nameAdjacent ? undefined : 'img'}
      aria-label={nameAdjacent ? undefined : name}
      aria-hidden={nameAdjacent ? 'true' : undefined}
      data-club-id={String(clubId ?? '')}
    >
      {showCrest ? (
        <img
          src={assetUrl(crest)}
          alt={nameAdjacent ? '' : name}
          loading="lazy"
          width={badgeSize}
          height={badgeSize}
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </span>
  );
}
