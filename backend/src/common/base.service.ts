import { Repository, FindOptionsWhere, ObjectLiteral } from 'typeorm';
import { PaginatedResult } from '../interfaces/pagination/pagination.interface.js'; 

export abstract class BaseService<T extends ObjectLiteral> {
  // Al usar "protected", permitimos que las clases hijas accedan al repositorio si lo necesitan
  constructor(protected readonly repository: Repository<T>) {}

  async paginate(
    page: number,
    limit: number,
    where: FindOptionsWhere<T> = {}
  ): Promise<PaginatedResult<T>> {
    const skip = (page - 1) * limit;
    
    const [data, total] = await this.repository.findAndCount({
      where,
      take: limit,
      skip: skip,
    });

    return {
      data,
      meta: {
        total,
        page,
        // Fallback a 1 si la tabla está vacía para evitar last_page: 0
        last_page: Math.ceil(total / limit) || 1, 
      }
    };
  }
}