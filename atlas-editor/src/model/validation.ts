import type { AtlasProject } from './types';
import { isValidGeometry, ringSelfIntersects } from './geo';

export type IssueSeverity = 'error' | 'warning' | 'info';

export interface ValidationIssue {
  code: string;
  severity: IssueSeverity;
  message: string;
  provinceId?: string;
  regionId?: number;
}

export function validateProject(project: AtlasProject): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const provinceIds = new Set<string>();
  const regionIds = new Set<number>();
  const ownerIds = new Set<string>();

  for (const region of project.regions) {
    if (!Number.isFinite(region.id)) {
      issues.push({ code: 'region-id', severity: 'error', message: 'توجد منطقة بمعرّف غير رقمي.' });
    } else if (regionIds.has(region.id)) {
      issues.push({
        code: 'region-duplicate',
        severity: 'error',
        message: `معرّف المنطقة ${region.id} مكرر.`,
        regionId: region.id,
      });
    }
    regionIds.add(region.id);
  }

  for (const owner of project.owners) {
    if (ownerIds.has(owner.id)) {
      issues.push({
        code: 'owner-duplicate',
        severity: 'error',
        message: `معرّف المالك ${owner.id} مكرر.`,
      });
    }
    ownerIds.add(owner.id);
  }

  if (project.provinces.length === 0) {
    issues.push({ code: 'empty-map', severity: 'info', message: 'الخريطة لا تحتوي على مقاطعات بعد.' });
  }

  const totalPoints = project.provinces.reduce(
    (total, province) => total + (province.geometry.coordinates[0]?.length ?? 0),
    0,
  );
  const checkIntersections = totalPoints <= 25_000;

  for (const province of project.provinces) {
    if (!province.id.trim()) {
      issues.push({ code: 'province-id-empty', severity: 'error', message: 'توجد مقاطعة بمعرّف فارغ.' });
    } else if (provinceIds.has(province.id)) {
      issues.push({
        code: 'province-duplicate',
        severity: 'error',
        message: `معرّف المقاطعة ${province.id} مكرر.`,
        provinceId: province.id,
      });
    }
    provinceIds.add(province.id);

    const ring = province.geometry.coordinates[0] ?? [];
    if (!isValidGeometry(province.geometry)) {
      issues.push({
        code: 'geometry-invalid',
        severity: 'error',
        message: `المقاطعة ${province.id}: الهندسة غير صالحة (أقل من 3 نقاط أو إحداثيات غير رقمية).`,
        provinceId: province.id,
      });
    } else {
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first && last && (first[0] !== last[0] || first[1] !== last[1])) {
        issues.push({
          code: 'geometry-open',
          severity: 'warning',
          message: `المقاطعة ${province.id}: حلقة المضلّع غير مغلقة.`,
          provinceId: province.id,
        });
      }
      if (checkIntersections && ringSelfIntersects(ring)) {
        issues.push({
          code: 'geometry-self-intersection',
          severity: 'error',
          message: `المقاطعة ${province.id}: حدود المضلّع تتقاطع مع نفسها.`,
          provinceId: province.id,
        });
      }
      for (const [lon, lat] of ring) {
        if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
          issues.push({
            code: 'geometry-range',
            severity: 'warning',
            message: `المقاطعة ${province.id}: إحداثيات خارج النطاق الجغرافي (-180..180 / -90..90).`,
            provinceId: province.id,
          });
          break;
        }
      }
    }

    if (!province.name.trim() && !province.name_ar.trim()) {
      issues.push({
        code: 'name-empty',
        severity: 'warning',
        message: `المقاطعة ${province.id}: لا يوجد اسم عربي أو إنجليزي.`,
        provinceId: province.id,
      });
    }

    if (!regionIds.has(province.region_id)) {
      issues.push({
        code: 'region-missing',
        severity: 'warning',
        message: `المقاطعة ${province.id}: المنطقة ${province.region_id} غير موجودة.`,
        provinceId: province.id,
        regionId: province.region_id,
      });
    }

    if (province.owner_id && !ownerIds.has(province.owner_id)) {
      issues.push({
        code: 'owner-missing',
        severity: 'warning',
        message: `المقاطعة ${province.id}: المالك ${province.owner_id} غير موجود في قائمة الملاك.`,
        provinceId: province.id,
      });
    }

    if (province.is_sea && province.terrain !== 'sea') {
      issues.push({
        code: 'sea-terrain',
        severity: 'warning',
        message: `المقاطعة ${province.id}: بحرية لكن التضاريس ليست "sea".`,
        provinceId: province.id,
      });
    }
    if (!province.is_sea && province.terrain === 'sea') {
      issues.push({
        code: 'land-sea-terrain',
        severity: 'warning',
        message: `المقاطعة ${province.id}: تضاريسها "sea" لكنها ليست بحرية.`,
        provinceId: province.id,
      });
    }

    if (province.population < 0 || province.garrison < 0) {
      issues.push({
        code: 'negative-values',
        severity: 'error',
        message: `المقاطعة ${province.id}: السكان أو الحامية بقيمة سالبة.`,
        provinceId: province.id,
      });
    }
    if (province.loyalty < 0 || province.loyalty > 100 || province.unrest < 0 || province.unrest > 100) {
      issues.push({
        code: 'percentage-range',
        severity: 'warning',
        message: `المقاطعة ${province.id}: الولاء أو الاضطراب خارج نطاق 0–100.`,
        provinceId: province.id,
      });
    }

    for (const neighbor of province.neighbors) {
      if (neighbor === province.id) {
        issues.push({
          code: 'neighbor-self',
          severity: 'warning',
          message: `المقاطعة ${province.id}: تشير إلى نفسها كجار.`,
          provinceId: province.id,
        });
        break;
      }
    }
  }

  if (!checkIntersections && project.provinces.length > 0) {
    issues.push({
      code: 'intersection-skipped',
      severity: 'info',
      message: 'تم تخطي فحص تقاطع الحدود لأن الخريطة كبيرة (أكثر من 25 ألف نقطة).',
    });
  }

  const order: Record<IssueSeverity, number> = { error: 0, warning: 1, info: 2 };
  return issues.sort((a, b) => order[a.severity] - order[b.severity]);
}
