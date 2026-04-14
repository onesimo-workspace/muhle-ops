import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Upload, File, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  accept?: string;
  label?: string;
  selectedFile?: File | null;
  onClear?: () => void;
  className?: string;
}

export function FileUpload({ onFileSelect, accept, label = "Upload File", selectedFile, onClear, className }: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className={cn("space-y-2", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={e => {
          const f = e.target.files?.[0];
          if (f) onFileSelect(f);
          e.target.value = "";
        }}
      />
      {selectedFile ? (
        <div className="flex items-center gap-2 rounded-md border border-input bg-muted/30 p-2 text-sm">
          <File className="h-4 w-4 text-muted-foreground shrink-0" />
          <span className="truncate flex-1">{selectedFile.name}</span>
          <span className="text-muted-foreground text-xs shrink-0">{(selectedFile.size / 1024).toFixed(0)} KB</span>
          {onClear && (
            <button type="button" onClick={onClear} className="text-muted-foreground hover:text-destructive">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
          <Upload className="mr-2 h-3.5 w-3.5" />{label}
        </Button>
      )}
    </div>
  );
}
