import React, { useMemo, useState } from 'react';
import { useScene } from './SceneProvider';
import { ImageIcon, ResizeIcon, PlusIcon, UploadIcon, DownloadIcon } from './icons';
import type { SoundEventKey } from '../types';

export const Sidebar: React.FC = () => {
  const {
    layout,
    setLayout,
    setBackgroundImage,
    backgroundImage,
    overlayImage,
    setOverlayImage,
    instanceBackgroundImage,
    setInstanceBackgroundImage,
    lockImages,
    setLockImages,
    soundMapping,
    setSoundMapping,
    soundAssets,
    setSoundAssets,
    packName,
    setPackName,
    packDescription,
    setPackDescription,
    packIcon,
    setPackIcon,
    originalCanvasSize,
    setOriginalCanvasSize,
    addGroup,
  } = useScene();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const overlayInputRef = React.useRef<HTMLInputElement>(null);
  const instanceBackgroundInputRef = React.useRef<HTMLInputElement>(null);
  const lockImagesInputRef = React.useRef<HTMLInputElement>(null);
  const soundsInputRef = React.useRef<HTMLInputElement>(null);
  const packIconInputRef = React.useRef<HTMLInputElement>(null);
  const soundFileInputRefs = React.useRef<Record<SoundEventKey, HTMLInputElement | null>>({
    play_instance: null,
    reset_all: null,
    reset_column: null,
    reset_row: null,
    start_benchmark: null,
    finish_benchmark: null,
  });
  const [soundDrafts, setSoundDrafts] = useState<Record<SoundEventKey, string>>({
    play_instance: '',
    reset_all: '',
    reset_column: '',
    reset_row: '',
    start_benchmark: '',
    finish_benchmark: '',
  });
  const [openSoundEvent, setOpenSoundEvent] = useState<SoundEventKey | null>('play_instance');
  const [openPanel, setOpenPanel] = useState<'textures' | 'sounds' | 'groups' | null>('textures');
  const soundEvents = Object.keys(soundMapping) as SoundEventKey[];
  const panelStyle: React.CSSProperties = {
    border: '1px solid #2a2f36',
    borderRadius: '8px',
    backgroundColor: '#0d1116',
    padding: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  };
  const panelHeaderStyle = (isOpen: boolean): React.CSSProperties => ({
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    padding: '6px 8px',
    borderRadius: '6px',
    backgroundColor: isOpen ? '#151b22' : '#10161c',
    border: `1px solid ${isOpen ? '#2a2f36' : '#1f252c'}`,
    color: '#e7e7e7',
    fontWeight: 600,
    letterSpacing: '0.2px',
  });
  const soundAssetMap = useMemo(() => {
    const map = new Map<string, { fileName: string }>();
    soundAssets.forEach((asset) => {
      map.set(`${asset.event}:${asset.id}`, { fileName: asset.fileName });
    });
    return map;
  }, [soundAssets]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const imageUrl = e.target?.result as string;
        setBackgroundImage(imageUrl);

        const img = new Image();
        img.onload = () => {
          setOriginalCanvasSize({ width: img.width, height: img.height });
        };
        img.src = imageUrl;
      };
      reader.readAsDataURL(file);
    }
  };

  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  const handleOverlayChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => setOverlayImage(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleInstanceBackgroundChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => setInstanceBackgroundImage(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleLockImagesChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const imageUrl = e.target?.result as string;
        const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
        setLockImages((prev) => [
          ...prev,
          { id, src: imageUrl, fileName: file.name, weight: 1 },
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleLockImageWeightChange = (id: string, weight: number) => {
    const nextWeight = Number.isFinite(weight) ? weight : 1;
    setLockImages((prev) => prev.map((img) => (img.id === id ? { ...img, weight: nextWeight } : img)));
  };

  const handleRemoveLockImage = (id: string) => {
    setLockImages((prev) => prev.filter((img) => img.id !== id));
  };

  const commitSoundDraft = (event: SoundEventKey) => {
    const draft = soundDrafts[event].trim();
    if (!draft) return;
    setSoundMapping((prev) => ({
      ...prev,
      [event]: prev[event].includes(draft) ? prev[event] : [...prev[event], draft],
    }));
    setSoundDrafts((prev) => ({ ...prev, [event]: '' }));
  };

  const downloadSoundsJson = () => {
    const payload = Object.fromEntries(
      Object.entries(soundMapping).map(([key, sounds]) => [key, { sounds }])
    );
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sounds.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSoundsImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        const nextMapping = { ...soundMapping };
        Object.keys(nextMapping).forEach((key) => {
          const entry = data[key];
          if (entry && Array.isArray(entry.sounds)) {
            nextMapping[key as keyof typeof nextMapping] = entry.sounds;
          }
        });
        setSoundMapping(nextMapping);
      } catch {
        alert('Invalid sounds.json format.');
      }
    };
    reader.readAsText(file);
  };

  const handleSoundFiles = (eventKey: SoundEventKey, files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const data = e.target?.result;
        if (!(data instanceof ArrayBuffer)) return;
        const baseName = file.name.replace(/\.[^/.]+$/, '');
        const id = `seedqueue:${baseName}`;
        setSoundAssets((prev) => {
          const existingIndex = prev.findIndex((asset) => asset.event === eventKey && asset.id === id);
          if (existingIndex === -1) {
            return [...prev, { id, fileName: file.name, data, event: eventKey }];
          }
          const next = [...prev];
          next[existingIndex] = { id, fileName: file.name, data, event: eventKey };
          return next;
        });
        setSoundMapping((prev) => ({
          ...prev,
          [eventKey]: prev[eventKey].includes(id) ? prev[eventKey] : [...prev[eventKey], id],
        }));
      };
      reader.readAsArrayBuffer(file);
    });
  };

  const updateSoundId = (eventKey: SoundEventKey, index: number, nextId: string) => {
    setSoundMapping((prev) => {
      const nextList = [...prev[eventKey]];
      const prevId = nextList[index];
      nextList[index] = nextId;
      setSoundAssets((assets) =>
        assets.map((asset) =>
          asset.event === eventKey && asset.id === prevId ? { ...asset, id: nextId } : asset
        )
      );
      return { ...prev, [eventKey]: nextList };
    });
  };

  const removeSoundId = (eventKey: SoundEventKey, index: number) => {
    setSoundMapping((prev) => {
      const nextList = [...prev[eventKey]];
      const [removed] = nextList.splice(index, 1);
      if (removed) {
        setSoundAssets((assets) => assets.filter((asset) => !(asset.event === eventKey && asset.id === removed)));
      }
      return { ...prev, [eventKey]: nextList };
    });
  };

  const readImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => setPackIcon(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handlePackIconDrop = (event: React.DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file) {
      readImageFile(file);
    }
  };

  const handlePackIconChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      readImageFile(file);
    }
  };

  return (
    <div style={{ width: '220px', backgroundColor: '#101316', padding: '12px', display: 'flex', flexDirection: 'column', gap: '1rem', position: 'fixed', top: '50%', left: '10px', transform: 'translateY(-50%)', borderRadius: '0 10px 10px 0', boxShadow: '0 6px 18px rgba(0,0,0,0.35)', border: '1px solid #2a2f36', zIndex: 10, maxHeight: '90vh', overflowY: 'auto' }}>
      <div>
        <h3 style={{ color: '#e7e7e7', margin: 0, marginBottom: '0.75rem', fontSize: '0.9rem' }}>Resource Pack</h3>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
          <button
            type="button"
            onClick={() => packIconInputRef.current?.click()}
            onDrop={handlePackIconDrop}
            onDragOver={(event) => event.preventDefault()}
            style={{
              width: '72px',
              height: '72px',
              minWidth: '72px',
              minHeight: '72px',
              padding: 0,
              border: '1px solid #2a2f36',
              borderRadius: '8px',
              backgroundColor: '#0b0e11',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              cursor: 'pointer',
              textAlign: 'center',
              lineHeight: 1.2,
            }}
          >
            {packIcon ? (
              <img
                src={packIcon}
                alt="Pack icon"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                draggable={false}
              />
            ) : (
              <span style={{ fontSize: '0.65rem', color: '#9aa4b2', padding: '0 6px' }}>
                Add Icon
              </span>
            )}
          </button>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              Pack Name
              <input type="text" value={packName} onChange={(e) => setPackName(e.target.value)} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              Description
              <input type="text" value={packDescription} onChange={(e) => setPackDescription(e.target.value)} />
            </label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {packIcon && <button onClick={() => setPackIcon(null)}>Remove</button>}
            </div>
          </div>
          <input type="file" accept="image/png" onChange={handlePackIconChange} style={{ display: 'none' }} ref={packIconInputRef} />
        </div>
      </div>
      <div>
        <h3 style={{ color: '#e7e7e7', margin: 0, marginBottom: '0.75rem', fontSize: '0.9rem' }}>Canvas</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <button onClick={handleBrowseClick} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ImageIcon />
            Wall Background
          </button>
          {backgroundImage && (
            <button onClick={() => setBackgroundImage(null)}>Clear Background</button>
          )}
          <input type="file" accept="image/png" onChange={handleFileChange} style={{ display: 'none' }} ref={fileInputRef} />
          <div style={{ color: '#c7d2e0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <ResizeIcon />
              <span>Canvas Size</span>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="number"
                value={originalCanvasSize.width}
                onChange={e => setOriginalCanvasSize(cs => ({ ...cs, width: parseInt(e.target.value) }))}
                style={{ width: '80px' }}
              />
              x
              <input
                type="number"
                value={originalCanvasSize.height}
                onChange={e => setOriginalCanvasSize(cs => ({ ...cs, height: parseInt(e.target.value) }))}
                style={{ width: '80px' }}
              />
            </div>
          </div>
        </div>
      </div>
      <div>
        <h3 style={{ color: '#e7e7e7', margin: 0, marginBottom: '0.75rem', fontSize: '0.9rem' }}>Layout</h3>
        <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', color: '#c7d2e0' }}>
          <input
            type="checkbox"
            checked={!!layout.replaceLockedInstances}
            onChange={(e) => setLayout((prev) => ({ ...prev, replaceLockedInstances: e.target.checked }))}
          />
          Replace locked instances instantly
        </label>
      </div>
      <div style={panelStyle}>
        <button
          type="button"
          onClick={() => setOpenPanel((prev) => (prev === 'textures' ? null : 'textures'))}
          style={panelHeaderStyle(openPanel === 'textures')}
        >
          <span style={{ color: '#e7e7e7', fontSize: '0.9rem' }}>Textures</span>
          <span style={{ fontSize: '0.7rem', color: '#9aa4b2' }}>{openPanel === 'textures' ? 'Hide' : 'Show'}</span>
        </button>
        {openPanel === 'textures' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button onClick={() => overlayInputRef.current?.click()}>Overlay Texture</button>
            {overlayImage && <button onClick={() => setOverlayImage(null)}>Clear Overlay</button>}
            <input type="file" accept="image/png" onChange={handleOverlayChange} style={{ display: 'none' }} ref={overlayInputRef} />
            <button onClick={() => instanceBackgroundInputRef.current?.click()}>Instance Background</button>
            {instanceBackgroundImage && <button onClick={() => setInstanceBackgroundImage(null)}>Clear Instance Background</button>}
            <input type="file" accept="image/png" onChange={handleInstanceBackgroundChange} style={{ display: 'none' }} ref={instanceBackgroundInputRef} />
            <button onClick={() => lockImagesInputRef.current?.click()}>Add Lock Images</button>
            <input type="file" accept="image/png" multiple onChange={handleLockImagesChange} style={{ display: 'none' }} ref={lockImagesInputRef} />
            {lockImages.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', color: '#c7d2e0' }}>
                {lockImages.map((img) => (
                  <div key={img.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <span style={{ fontSize: '0.75rem' }}>{img.fileName}</span>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <label style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                        Weight
                        <input
                          type="number"
                          min={0}
                          value={img.weight ?? 1}
                          onChange={(e) => handleLockImageWeightChange(img.id, parseFloat(e.target.value))}
                          style={{ width: '70px' }}
                        />
                      </label>
                      <button onClick={() => handleRemoveLockImage(img.id)}>Remove</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div style={panelStyle}>
        <button
          type="button"
          onClick={() => setOpenPanel((prev) => (prev === 'sounds' ? null : 'sounds'))}
          style={panelHeaderStyle(openPanel === 'sounds')}
        >
          <span style={{ color: '#e7e7e7', fontSize: '0.9rem' }}>Sounds</span>
          <span style={{ fontSize: '0.7rem', color: '#9aa4b2' }}>{openPanel === 'sounds' ? 'Hide' : 'Show'}</span>
        </button>
        {openPanel === 'sounds' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', color: '#c7d2e0', marginTop: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', color: '#9aa4b2' }}>sounds.json</span>
              <button
                type="button"
                onClick={() => soundsInputRef.current?.click()}
                title="Import sounds.json"
                aria-label="Import sounds.json"
                style={{ width: '28px', height: '28px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <UploadIcon />
              </button>
              <button
                type="button"
                onClick={downloadSoundsJson}
                title="Download sounds.json"
                aria-label="Download sounds.json"
                style={{ width: '28px', height: '28px', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <DownloadIcon />
              </button>
              <input type="file" accept=".json" onChange={handleSoundsImport} style={{ display: 'none' }} ref={soundsInputRef} />
            </div>
            {soundEvents.map((eventKey) => (
              <div key={eventKey} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', borderTop: '1px solid #2a2f36', paddingTop: '0.5rem' }}>
                <button
                  onClick={() => setOpenSoundEvent((prev) => (prev === eventKey ? null : eventKey))}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <span style={{ fontSize: '0.75rem', color: '#c7d2e0' }}>{eventKey}</span>
                  <span style={{ fontSize: '0.7rem', color: '#9aa4b2' }}>
                    {soundMapping[eventKey].length} sound{soundMapping[eventKey].length === 1 ? '' : 's'}
                  </span>
                </button>
                {openSoundEvent === eventKey && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.7rem', color: '#9aa4b2' }}>Attach .ogg files or add IDs.</span>
                      <button onClick={() => soundFileInputRefs.current[eventKey]?.click()}>Add .ogg</button>
                      <input
                        type="file"
                        accept=".ogg"
                        multiple
                        onChange={(e) => handleSoundFiles(eventKey, e.target.files)}
                        style={{ display: 'none' }}
                        ref={(el) => {
                          soundFileInputRefs.current[eventKey] = el;
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <input
                        type="text"
                        value={soundDrafts[eventKey]}
                        onChange={(e) => setSoundDrafts((prev) => ({ ...prev, [eventKey]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitSoundDraft(eventKey);
                          }
                        }}
                        placeholder="seedqueue:your_sound (press Enter)"
                      />
                    </div>
                    {soundMapping[eventKey].length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {soundMapping[eventKey].map((id, index) => {
                          const assetMeta = soundAssetMap.get(`${eventKey}:${id}`);
                          return (
                            <div key={`${id}-${index}`} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                              <input
                                type="text"
                                value={id}
                                onChange={(e) => updateSoundId(eventKey, index, e.target.value)}
                              />
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontSize: '0.7rem', color: '#9aa4b2' }}>
                                  {assetMeta ? `File: ${assetMeta.fileName}` : 'No file attached'}
                                </span>
                                <button onClick={() => removeSoundId(eventKey, index)}>Remove</button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={panelStyle}>
        <button
          type="button"
          onClick={() => setOpenPanel((prev) => (prev === 'groups' ? null : 'groups'))}
          style={panelHeaderStyle(openPanel === 'groups')}
        >
          <span style={{ color: '#e7e7e7', fontSize: '0.9rem' }}>Groups</span>
          <span style={{ fontSize: '0.7rem', color: '#9aa4b2' }}>{openPanel === 'groups' ? 'Hide' : 'Show'}</span>
        </button>
        {openPanel === 'groups' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '0.5rem' }}>
            <button onClick={() => addGroup('main')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <PlusIcon />
              Add Main Group
            </button>
            <button onClick={() => addGroup('preparing')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <PlusIcon />
              Add Preparing Group
            </button>
            <button onClick={() => addGroup('locked')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <PlusIcon />
              Add Locked Group
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
