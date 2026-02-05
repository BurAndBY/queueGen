import React, { useRef, useState } from 'react';
import JSZip from 'jszip';
import { useScene } from './SceneProvider';
import type { Group, Layout, PositionsGroup, LayoutUnparsed } from '../types';

interface ToolbarProps { }

export const Toolbar: React.FC<ToolbarProps> = () => {
  const {
    setLayout,
    originalCanvasSize,
    layout,
    backgroundImage,
    overlayImage,
    instanceBackgroundImage,
    lockImages,
    soundMapping,
    soundAssets,
    packName,
    packDescription,
    packIcon,
  } = useScene();
  const importFileInputRef = useRef<HTMLInputElement>(null);
  const [isExportingPack, setIsExportingPack] = useState(false);

  const validateCoordinates = (x: number, y: number, width: number, height: number, canvasWidth: number, canvasHeight: number): string | null => {
    const tolerance = 0.001;
    if (x < -tolerance || y < -tolerance) {
      return 'Coordinates cannot be negative.';
    }
    if (x + width > canvasWidth + tolerance || y + height > canvasHeight + tolerance) {
      return 'Group extends beyond canvas boundaries.';
    }
    return null;
  };

  const buildCustomLayout = () => {
    const layoutToExport: Partial<Layout> = {};
    const scaleAndCleanGroup = (group: Group) => {
      const { type, id, ...rest } = group;
      const scaledGroup: any = { ...rest };
      const minDim = Math.min(originalCanvasSize.width, originalCanvasSize.height);

      if (type === 'grid') {
        const validationError = validateCoordinates(group.x, group.y, group.width, group.height, originalCanvasSize.width, originalCanvasSize.height);
        if (validationError) {
          alert(validationError);
          throw new Error(validationError);
        }
      } else if (type === 'positions' && (group as PositionsGroup).positions) {
        for (const pos of (group as PositionsGroup).positions) {
          const validationError = validateCoordinates(pos.x, pos.y, pos.width, pos.height, originalCanvasSize.width, originalCanvasSize.height);
          if (validationError) {
            alert(validationError);
            throw new Error(validationError);
          }
        }
      }

      if (scaledGroup.x !== undefined) scaledGroup.x /= originalCanvasSize.width;
      if (scaledGroup.y !== undefined) scaledGroup.y /= originalCanvasSize.height;
      if (scaledGroup.width !== undefined) scaledGroup.width /= originalCanvasSize.width;
      if (scaledGroup.height !== undefined) scaledGroup.height /= originalCanvasSize.height;
      if (scaledGroup.padding !== undefined && minDim > 0) scaledGroup.padding /= minDim;

      if (type === 'positions' && (scaledGroup as PositionsGroup).positions) {
        scaledGroup.positions = (scaledGroup as PositionsGroup).positions.map(pos => ({
          x: pos.x / originalCanvasSize.width,
          y: pos.y / originalCanvasSize.height,
          width: pos.width / originalCanvasSize.width,
          height: pos.height / originalCanvasSize.height,
        }));
      }
      return scaledGroup;
    };

    try {
      if (layout.main) {
        layoutToExport.main = scaleAndCleanGroup(layout.main);
      }
      if (layout.preparing) {
        layoutToExport.preparing = layout.preparing.map(scaleAndCleanGroup);
      }
      if (layout.locked) {
        layoutToExport.locked = scaleAndCleanGroup(layout.locked);
      }
      if (layout.replaceLockedInstances) {
        layoutToExport.replaceLockedInstances = layout.replaceLockedInstances;
      }
    } catch (error) {
      console.error('Export validation failed:', error);
      return null;
    }
    return layoutToExport;
  };

  const exportLayout = () => {
    const layoutToExport = buildCustomLayout();
    if (!layoutToExport) return;

    const data = JSON.stringify(layoutToExport, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'custom_layout.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const dataUrlToUint8Array = (dataUrl: string) => {
    const base64 = dataUrl.split(',')[1] || '';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  };

  const exportResourcePack = async () => {
    const layoutToExport = buildCustomLayout();
    if (!layoutToExport) return;
    try {
      setIsExportingPack(true);
      const zip = new JSZip();
      const textureRoot = 'assets/seedqueue/textures/gui/wall';
      const soundRoot = 'assets/seedqueue/sounds';

      zip.file('pack.mcmeta', JSON.stringify({
        pack: {
          pack_format: 15,
          description: packDescription || packName || 'SeedQueue Wall Pack',
        }
      }, null, 2));

      if (packIcon) {
        zip.file('pack.png', dataUrlToUint8Array(packIcon));
      }

      zip.file('assets/seedqueue/wall/custom_layout.json', JSON.stringify(layoutToExport, null, 2));

      if (backgroundImage) {
        zip.file(`${textureRoot}/background.png`, dataUrlToUint8Array(backgroundImage));
      }
      if (overlayImage) {
        zip.file(`${textureRoot}/overlay.png`, dataUrlToUint8Array(overlayImage));
      }
      if (instanceBackgroundImage) {
        zip.file(`${textureRoot}/instance_background.png`, dataUrlToUint8Array(instanceBackgroundImage));
      }
      if (lockImages.length > 0) {
        lockImages.forEach((img, index) => {
          const fileName = index === 0 ? 'lock.png' : `lock-${index}.png`;
          zip.file(`${textureRoot}/${fileName}`, dataUrlToUint8Array(img.src));
          if (img.weight !== undefined && img.weight !== 1) {
            zip.file(`${textureRoot}/${fileName}.mcmeta`, JSON.stringify({ seedqueue: { weight: img.weight } }, null, 2));
          }
        });
      }

      soundAssets.forEach((asset) => {
        const idPart = asset.id.includes(':') ? asset.id.split(':')[1] : asset.id;
        const safeName = idPart.replace(/[^a-zA-Z0-9_/-]/g, '_');
        zip.file(`${soundRoot}/${safeName}.ogg`, asset.data);
      });

      const soundsJson = Object.fromEntries(
        Object.entries(soundMapping).map(([key, sounds]) => [key, { sounds }])
      );
      zip.file('assets/seedqueue/sounds.json', JSON.stringify(soundsJson, null, 2));

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${packName || 'seedqueue-resource-pack'}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setIsExportingPack(false);
    }
  };

  const handleImportFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const importedLayout: LayoutUnparsed = JSON.parse(e.target?.result as string);
          const convertToPixels = (value: number | undefined, dimension: 'width' | 'height', fallback: number) => {
            if (value === undefined || value === null || Number.isNaN(value)) return fallback;
            return value < 1 ? value * (dimension === 'width' ? originalCanvasSize.width : originalCanvasSize.height) : value;
          };
          const convertPadding = (value: number | undefined) => {
            if (value === undefined || value === null || Number.isNaN(value)) return undefined;
            if (value < 1) {
              const minDim = Math.min(originalCanvasSize.width, originalCanvasSize.height);
              return value * minDim;
            }
            return value;
          };

          const getGroupType = (group: any): 'grid' | 'positions' => {
            return 'positions' in group ? 'positions' : 'grid';
          };

          let groupId = 0;

          const processGroup = (group: any): Group => {
            let newGroup = {
              id: `${groupId}`,
              type: getGroupType(group),
              ...group
            };
            groupId++;

            const fallbackWidth = originalCanvasSize.width;
            const fallbackHeight = originalCanvasSize.height;
            newGroup.x = convertToPixels(group.x, 'width', 0);
            newGroup.y = convertToPixels(group.y, 'height', 0);
            newGroup.width = convertToPixels(group.width, 'width', fallbackWidth);
            newGroup.height = convertToPixels(group.height, 'height', fallbackHeight);
            if ('padding' in group) {
              newGroup.padding = convertPadding(group.padding);
            }

            if (newGroup.type === 'positions' && newGroup.positions) {
              newGroup.positions = newGroup.positions.map((pos: any) => ({
                x: convertToPixels(pos.x, 'width', 0),
                y: convertToPixels(pos.y, 'height', 0),
                width: convertToPixels(pos.width, 'width', fallbackWidth),
                height: convertToPixels(pos.height, 'height', fallbackHeight),
              }));
            }

            return newGroup as Group;
          };

          const processedLayout: Layout = {};
          if (importedLayout.main) processedLayout.main = processGroup(importedLayout.main);
          if (importedLayout.preparing) processedLayout.preparing = importedLayout.preparing.map(processGroup);
          if (importedLayout.locked) processedLayout.locked = processGroup(importedLayout.locked);
          if (importedLayout.replaceLockedInstances) processedLayout.replaceLockedInstances = importedLayout.replaceLockedInstances;

          setLayout(processedLayout);
        } catch (error) {
          alert('Error parsing layout file. Please ensure it is a valid JSON.');
          console.error('Error parsing layout file:', error);
        }
      };
      reader.readAsText(file);
    }
  };

  const handleImportClick = () => {
    importFileInputRef.current?.click();
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100vw',
        height: '60px',
        backgroundColor: '#101316',
        borderBottom: '1px solid #2a2f36',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 1rem',
        zIndex: 20,
        boxSizing: 'border-box',
      }}>
      <h1 style={{ color: '#e7e7e7', margin: 0, gridColumn: '2', fontSize: '1rem' }}>queueGen</h1> {/* Title in left column */}
      <div style={{ display: 'flex', flexDirection: 'row', gap: '1rem', justifyContent: 'flex-end', gridColumn: '3' }}> {/* Buttons in right column */}
        <button onClick={handleImportClick}>
          Import Custom Layout
        </button>
        <input type="file" accept=".json" onChange={handleImportFileChange} style={{ display: 'none' }} ref={importFileInputRef} />
        <button onClick={exportLayout}>
          Export Custom Layout
        </button>
        <button onClick={exportResourcePack} disabled={isExportingPack}>
          {isExportingPack ? 'Exporting…' : 'Export Resource Pack'}
        </button>
      </div>
    </div >
  );
};
