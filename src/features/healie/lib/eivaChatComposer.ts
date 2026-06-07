export type ComposerEnterBehavior = "send" | "newline" | "ignore";

export function getComposerEnterBehavior(params: {
  key: string;
  shiftKey: boolean;
  isComposing: boolean;
  keyCode?: number;
}): ComposerEnterBehavior {
  if (params.key !== "Enter") {
    return "ignore";
  }

  if (params.shiftKey) {
    return "newline";
  }

  if (params.isComposing || params.keyCode === 229) {
    return "newline";
  }

  return "send";
}
