import { performBackup } from "../server/services/backup.service";

async function main() {
  let exitCode = 0;

  try {
    const result = await performBackup();
    console.log(result.message);
    console.log(`Saved to: ${result.filePath}`);
  } catch (error) {
    exitCode = 1;
    console.error("Backup failed:", error);
  } finally {
    process.exit(exitCode);
  }
}

main();


























