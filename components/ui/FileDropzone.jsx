"use client";

import React, { useRef, useState } from "react";
import { Image as ImageIcon, RefreshCw, Trash2, UploadCloud } from "lucide-react";

const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;

function formatBytes(bytes) {
  if (!bytes || !Number.isFinite(bytes)) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FileDropzone({
  label,
  value, // dataUrl or image url
  fileInfo, // optional { name, size }
  onFileSelect, // (file) => void
  onRemove, // () => void
  accept = "image/png,image/jpeg",
  allowedTypes = ["image/png", "image/jpeg", "image/jpg"],
  typeErrorMessage = "Please upload a PNG or JPG image.",
  hint = "PNG or JPG, max 5MB",
  checkerboard = false,
  maxBytes = DEFAULT_MAX_BYTES,
  className = "",
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [localFileInfo, setLocalFileInfo] = useState(null);

  const validateAndEmit = (file) => {
    setError("");
    if (!file) return;
    if (!allowedTypes.includes(file.type)) {
      setError(typeErrorMessage);
      return;
    }
    if (file.size > maxBytes) {
      setError(`File must be smaller than ${Math.round(maxBytes / (1024 * 1024))}MB.`);
      return;
    }
    setLocalFileInfo({ name: file.name, size: file.size });
    onFileSelect?.(file);
  };

  const meta = fileInfo || localFileInfo;
  const checkerboardStyle = checkerboard
    ? {
        backgroundImage:
          "linear-gradient(45deg, #f1f5f9 25%, transparent 25%), linear-gradient(-45deg, #f1f5f9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f1f5f9 75%), linear-gradient(-45deg, transparent 75%, #f1f5f9 75%)",
        backgroundSize: "14px 14px",
        backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0px",
      }
    : undefined;

  return (
    <div className={`flex flex-col ${className}`}>
      {label && (
        <span className="text-[13px] font-medium text-slate-700 mb-1.5">
          {label}
        </span>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          validateAndEmit(f);
          e.target.value = "";
        }}
      />

      {value ? (
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3 h-44">
          <div
            style={checkerboardStyle}
            className="flex flex-1 items-center justify-center overflow-hidden rounded-lg bg-white border border-slate-200/80 p-2"
          >
            <img
              src={value}
              alt={label || "Uploaded image"}
              className="max-h-20 w-auto object-contain"
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              {meta?.name ? (
                <p className="truncate text-[11px] font-medium text-slate-600">
                  {meta.name}
                  {meta.size ? ` · ${formatBytes(meta.size)}` : ""}
                </p>
              ) : (
                <p className="text-[11px] text-slate-400">Uploaded</p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <RefreshCw className="h-3 w-3" strokeWidth={1.75} />
                Replace
              </button>
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setLocalFileInfo(null);
                  onRemove?.();
                }}
                aria-label={`Remove ${label || "image"}`}
                className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2 py-1 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition-colors"
              >
                <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            validateAndEmit(e.dataTransfer.files?.[0]);
          }}
          className={`flex h-44 w-full flex-col items-center justify-center rounded-xl border border-dashed p-4 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            dragging
              ? "border-blue-500 bg-blue-50/50"
              : "border-slate-300 bg-slate-50/40 hover:border-slate-400 hover:bg-slate-50"
          }`}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-500 mb-2 shadow-sm">
            {dragging ? (
              <UploadCloud className="h-4 w-4 text-blue-600" strokeWidth={1.75} />
            ) : (
              <ImageIcon className="h-4 w-4" strokeWidth={1.75} />
            )}
          </div>
          <span className="text-xs font-medium text-slate-700">
            Click to upload or drag & drop
          </span>
          <span className="mt-0.5 text-[11px] text-slate-400">{hint}</span>
        </button>
      )}

      {error && (
        <p className="mt-1 text-xs text-rose-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
