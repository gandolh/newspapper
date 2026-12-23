import { useCallback, useRef, useState } from "react";
import { Button, EmptyState, Icon, ListEnd, Modal, Skeleton } from "../ui";
import { api, ApiError } from "@/lib/api";
import { withBase } from "@/lib/base";
import { useLongList } from "@/lib/useLongList";

const FIRST_PICTURES = 200;
const MOST_PICTURES = 500;

export function uploadThumbSrc(url: string): string {
  return withBase(url);
}

export interface UploadSummary {
  id: number;
  ref: string;
  filename: string;
  width: number | null;
  height: number | null;
  bytes: number;
  src: string;
  url: string;
}

export interface ImagePickerProps {
  open: boolean;
  onClose: () => void;
  onChoose: (ref: string) => void;
}

async function askUploads(limit: number, signal: AbortSignal): Promise<UploadSummary[]> {
  try {
    return await api<UploadSummary[]>(`/api/uploads?limit=${limit}`, { signal });
  } catch (err) {
    throw err instanceof ApiError ? err : new Error("Could not list uploads.", { cause: err });
  }
}

export function ImagePicker({ open, onClose, onChoose }: ImagePickerProps) {
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const ask = useCallback((limit: number, signal: AbortSignal) => {
    setUploadError(null);
    return askUploads(limit, signal);
  }, []);
  const list = useLongList({ ask: open ? ask : null, first: FIRST_PICTURES });
  const uploads = list.rows;
  const error = uploadError ?? (list.asking ? null : list.failure);

  const upload = async (file: File): Promise<void> => {
    setBusy(true);
    setUploadError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const created = await api<UploadSummary>("/api/uploads", { method: "POST", body });
      onChoose(created.src);
      onClose();
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  };

  function refresh() {
    if (uploads === null) list.retry();
    else void list.reload();
  }

  return (
    <Modal open={open} onClose={onClose} title="Choose an image" width={680}>
      <div className="mb-half flex items-center gap-hair">
        <Button size="sm" loading={busy} onClick={() => fileRef.current?.click()}>
          Upload an image
        </Button>
        <Button variant="ghost" size="sm" onClick={refresh}>
          Refresh
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="absolute -m-px size-px overflow-hidden border-0 p-0 whitespace-nowrap [clip-path:inset(50%)]"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }}
        />
      </div>

      {error && (
        <p
          className="mb-snug flex items-start gap-half font-chrome text-hint leading-hint font-medium text-grease"
          role="alert"
        >
          <Icon name="alert" /> {error}
        </p>
      )}

      {uploads === null && list.asking && <Skeleton height={120} />}

      {uploads !== null && uploads.length === 0 && !error && (
        <EmptyState title="No uploads yet" hint="Upload an image and it will appear here." />
      )}

      {uploads !== null && uploads.length > 0 && (
        <div className="max-h-[50vh] overflow-auto">
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-snug">
            {uploads.map((upload) => (
              <li key={upload.id}>
                <Button
                  variant="ghost"
                  className="h-auto w-full flex-col items-stretch p-[4px] text-left phone:h-auto"
                  onClick={() => {
                    onChoose(upload.src);
                    onClose();
                  }}
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-[4px]">
                    <img
                      src={uploadThumbSrc(upload.url)}
                      alt={upload.filename}
                      width={upload.width ?? undefined}
                      height={upload.height ?? undefined}
                      className="h-[104px] w-full bg-board object-cover shadow-[0_0_0_1px_var(--color-hairline)]"
                      loading="lazy"
                    />
                    <span className="overflow-hidden text-label leading-label font-semibold text-ellipsis whitespace-nowrap text-graphite-soft">
                      {upload.filename}
                    </span>
                  </span>
                </Button>
              </li>
            ))}
          </ul>
          <ListEnd
            {...list.end}
            endText={uploads.length >= MOST_PICTURES ? `The newest ${MOST_PICTURES} are shown` : undefined}
          />
        </div>
      )}
    </Modal>
  );
}
