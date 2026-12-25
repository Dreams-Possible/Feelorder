import type { DataType } from "../share/document";
import { indexHierarchy, pathTo } from "../share/hierarchy";

export const indexTypes = indexHierarchy<DataType>;
export type TypeIndex = ReturnType<typeof indexTypes>;

export function typePath(index: TypeIndex, id: string) {
    return pathTo(index, id).map((type) => type.id);
}
