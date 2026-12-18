import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Assessor } from "@/components/Assessor";

const sample = (name: string) => readFile(join(process.cwd(), "samples", name), "utf8");

export default async function Page() {
  const [flawed, strong] = await Promise.all([sample("flawed-prd.md"), sample("good-prd.md")]);
  return <Assessor samples={{ flawed, strong }} />;
}
