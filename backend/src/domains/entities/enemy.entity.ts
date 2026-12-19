import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Enemigo que suelta materiales. El id es el MonsterTemplateID de MonsterConfig.json. */
@Entity('enemies')
export class Enemy {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  // URL de la imagen en la wiki de Fandom (achicada a 256 px), emparejada por nombre en inglés.
  // Es opcional: queda null si el enemigo no emparejó o la wiki no respondió y no había valor guardado.
  @Column({ type: 'text', nullable: true })
  icon: string | null;

  // Rango normalizado de MonsterTemplateConfig.json: Minion y MinionLv2 -> NORMAL,
  // Elite -> ELITE, LittleBoss -> BOSS, BigBoss -> BIG_BOSS; otro valor -> null.
  @Column({ type: 'varchar', length: 20, nullable: true })
  rank: string | null;

  // Elementos débiles (StanceWeakList): Physical, Fire, Ice, Thunder, Wind, Quantum, Imaginary.
  @Column({ type: 'text', array: true, nullable: true })
  weaknesses: string[] | null;

  // Resistencia por elemento (DamageTypeResistance), p. ej. { "Ice": 0.2 }.
  @Column({ type: 'jsonb', nullable: true })
  resistances: Record<string, number> | null;

  // MonsterIntroduction del TextMap, con las etiquetas del juego sin limpiar.
  @Column({ type: 'text', nullable: true })
  description: string | null;
}
