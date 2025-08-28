import { CHARACTER_LIST } from "../config/CharacterConstants";
import { PALETTE } from "../config/ThemeConstants";

export const characterColorMap: Record<string, string> = CHARACTER_LIST.reduce(
    (acc, character, i) => {
        acc[character] = PALETTE[i % PALETTE.length];
        return acc;
    },
    {} as Record<string, string>
);