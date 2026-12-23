import { IsIn, IsOptional } from 'class-validator';
import { TIER_MODES } from '../tier.constants.js';
import type { TierMode } from '../tier.constants.js';

export class TierQueryDto {
  @IsOptional()
  @IsIn([...TIER_MODES], {
    message: `mode debe ser uno de: ${TIER_MODES.join(', ')}`,
  })
  mode?: TierMode;
}
