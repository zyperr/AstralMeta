import { IsIn } from 'class-validator';
import { TIER_MODES } from '../tier.constants.js';
import type { TierMode } from '../tier.constants.js';

export class TierModeParamDto {
  @IsIn([...TIER_MODES], {
    message: `mode debe ser uno de: ${TIER_MODES.join(', ')}`,
  })
  mode: TierMode;
}
