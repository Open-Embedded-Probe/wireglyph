import { test } from "node:test";
import { labelsClear } from "./random-labels.ts";

test("random circuits 751 to 1500: no label is over another, a wire, a symbol or a part", () => labelsClear(751, 1500));
