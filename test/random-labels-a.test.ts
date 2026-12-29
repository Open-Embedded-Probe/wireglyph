import { test } from "node:test";
import { labelsClear } from "./random-labels.ts";

test("random circuits 1 to 750: no label is over another, a wire, a symbol or a part", () => labelsClear(1, 750));
