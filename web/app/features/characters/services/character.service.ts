import { PaginatedCharacters } from "../interfaces/character.interface";


const API_URL = process.env.API_URL
console.log("API_URL:", API_URL);


export async function getCharacterById(id: number) {
  const response = await fetch(`${API_URL}characters/${id}`); // Asegúrate de que esta URL coincida con tu controlador de NestJS

  if (!response.ok) {
    // 1. Extraemos el mensaje de error real que manda NestJS
    const errorBody = await response.json().catch(() => ({ message: 'Error desconocido' }));
    
    // 2. Lo imprimimos en la consola de tu terminal de Next.js
    console.error(`NestJS devolvió status ${response.status}:`, errorBody);
    
    throw new Error(`Error al cargar el personaje con ID ${id}`);
  }

  return response.json();
}
export async function getCharacters(

 page: number = 1,
 limit: number = 10,
 name?: string,
 element?:string,
 path?:string
): Promise<PaginatedCharacters>{
    const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
    });

    if (name) params.append("name", name);
    if (element) params.append("element", element);
    if (path) params.append("path", path);

    const response = await fetch(`${API_URL}characters?${params?.toString()}`);

    if(!response.ok){
        throw new Error(`Error fetching characters: ${response.statusText}`);
    }

    const data = await response.json();

    return data;
}