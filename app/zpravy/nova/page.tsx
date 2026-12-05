import { Disclaimer } from "@/components/disclaimer";
import { UploadForm } from "@/components/upload-form";

export default function NewReportPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">Nová zpráva</h1>
      <p className="text-lg text-slate-700">
        Vyfoťte všechny stránky zprávy (nebo nahrajte PDF). Zprávu uložíme, přepíšeme, přeložíme odborné výrazy a
        srozumitelně vysvětlíme. Zpracování trvá asi minutu na stránku.
      </p>
      <UploadForm />
      <Disclaimer />
    </div>
  );
}
