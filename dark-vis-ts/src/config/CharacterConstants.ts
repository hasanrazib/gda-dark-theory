import { PALETTE } from "./ThemeConstants";

export const CHARACTER_LIST = [
    "jonas kahnwald / adam (j)",
    "martha nielsen / eve (m)",
    "claudia tiedemann (j)",
    "noah / hanno tauber (j)",
    "ulrich nielsen (j)",
    "elisabeth doppler (j)",
    "charlotte doppler (j)",
    "hannah kahnwald (j)",
    "helge doppler (j)",
    "bartosz tiedemann (j)",
];

export type CharacterColorMap = {
    [key: string]: string;
};

export const DEFAULT_COLOR_MAP: CharacterColorMap = CHARACTER_LIST.reduce(
    (acc, character, i) => {
        acc[character] = PALETTE[i % PALETTE.length];
        return acc;
    },
    {} as CharacterColorMap
);
