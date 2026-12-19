import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { DOMAIN_TYPES } from '../utils/domain-parsers.js';

export class DomainQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn([...DOMAIN_TYPES], {
    message: `type debe ser uno de: ${DOMAIN_TYPES.join(', ')}`,
  })
  type?: string;
}
