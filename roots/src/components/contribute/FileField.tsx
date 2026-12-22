import { useEffect, useRef, useState } from 'react';
import { formatBytes, type FileFieldKind } from '../../contributions/validation';
import './FileField.css';

interface FileFieldProps {
  kind: FileFieldKind;
  title: string;
  hint: string;
  accept: string;
  files: File[];
  onChange: (files: File[]) => void;
  error?: string;
}

const KIND_ICON: Record<FileFieldKind, string> = {
  photographs:
    'M2 5.5h2.2L5.4 3.5h5.2l1.2 2H14v7H2Z M8 13.5a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6Z',
  audioRecordings:
    'M8 2v8M5.5 5v4M2.5 7v2M10.5 5v4M13.5 7v2M8 12.5v2M5 14.5h6',
  documents: 'M4 2h5l3 3v9H4Z M9 2v3h3 M5.8 8.2h4.4M5.8 10.8h4.4M5.8 13.4h2.6',
};

/**
 * One optional attachment group (photographs / audio / documents).
 *
 * A real file input dressed as a drop plate: click to choose, or drag
 * files onto it. Selected files are listed with size and a working
 * remove control; photographs get thumbnails. Files live only in memory
 * until the form is submitted — the draft notice says so.
 */
export default function FileField({
  kind,
  title,
  hint,
  accept,
  files,
  onChange,
  error,
}: FileFieldProps) {
  const inputId = `contribution-files-${kind}`;
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Object URLs for photo thumbnails, revoked when the list changes.
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  useEffect(() => {
    const next: Record<string, string> = {};
    if (kind === 'photographs') {
      files.forEach((f) => {
        if (f.type.startsWith('image/')) next[f.name + f.size] = URL.createObjectURL(f);
      });
    }
    setThumbs(next);
    return () => Object.values(next).forEach((u) => URL.revokeObjectURL(u));
  }, [files, kind]);

  const addFiles = (incoming: FileList | File[]) => {
    const list = [...incoming];
    if (!list.length) return;
    onChange([...files, ...list]);
    if (inputRef.current) inputRef.current.value = '';
  };

  const removeAt = (index: number) => {
    onChange(files.filter((_, i) => i !== index));
  };

  return (
    <div className="file-field">
      <div className="file-field__head">
        <span className="file-field__title" id={`${inputId}-title`}>
          {title}
        </span>
        <span className="file-field__optional">Optional</span>
      </div>
      <p className="file-field__hint" id={`${inputId}-hint`}>
        {hint}
      </p>

      <div
        className={`file-field__drop${dragging ? ' is-dragging' : ''}`}
        onDragEnter={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
      >
        <svg
          className="file-field__icon"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={KIND_ICON[kind]} />
        </svg>
        <label htmlFor={inputId} className="file-field__choose">
          Choose {title.toLowerCase()}
        </label>
        <span className="file-field__or">or drag files here</span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          className="file-field__input"
          accept={accept}
          multiple
          aria-labelledby={`${inputId}-title`}
          aria-describedby={`${inputId}-hint${error ? ` ${inputId}-error` : ''}`}
          aria-invalid={Boolean(error)}
          onChange={(e) => e.target.files && addFiles(e.target.files)}
        />
      </div>

      {files.length > 0 ? (
        <ul className="file-field__list">
          {files.map((file, i) => {
            const thumb = thumbs[file.name + file.size];
            return (
              <li key={`${file.name}-${file.size}-${i}`} className="file-field__item">
                {thumb ? (
                  <img src={thumb} alt="" className="file-field__thumb" />
                ) : (
                  <span className="file-field__thumb file-field__thumb--blank" aria-hidden="true">
                    {kind === 'audioRecordings' ? '♪' : kind === 'documents' ? '▤' : '▣'}
                  </span>
                )}
                <span className="file-field__meta">
                  <span className="file-field__name">{file.name}</span>
                  <span className="file-field__size">{formatBytes(file.size)}</span>
                </span>
                <button
                  type="button"
                  className="file-field__remove"
                  onClick={() => removeAt(i)}
                  aria-label={`Remove ${file.name}`}
                >
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M4 4l8 8M12 4l-8 8"
                      stroke="currentColor"
                      strokeWidth="1.3"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="file-field__empty">No files attached yet.</p>
      )}

      {error && (
        <p className="file-field__error" id={`${inputId}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
