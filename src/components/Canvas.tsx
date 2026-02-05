import React, { useEffect, useState } from 'react';
import { Rnd } from 'react-rnd';
import { useScene } from './SceneProvider';
import { useEditing } from './EditingProvider';
import { Group } from './Group';

interface CanvasProps {
  scale: number;
}

export const Canvas: React.FC<CanvasProps> = ({ scale }) => {
  const { backgroundImage, overlayImage, layout, updateGroup, originalCanvasSize, selectedGroup, setSelectedGroup } = useScene();
  const { isEditing } = useEditing();
  const snapThreshold = 24;
  const [snapGuides, setSnapGuides] = useState<{ x?: number; y?: number }>({});

  const snapCoordinate = (value: number, targets: { value: number; kind: 'min' | 'center' | 'max' }[], threshold: number) => {
    let best = value;
    let bestDistance = threshold + 1;
    let snappedTarget: number | undefined;
    let snappedKind: 'min' | 'center' | 'max' | undefined;
    targets.forEach((target) => {
      const distance = Math.abs(value - target.value);
      if (distance <= threshold && distance < bestDistance) {
        best = target.value;
        bestDistance = distance;
        snappedTarget = target.value;
        snappedKind = target.kind;
      }
    });
    return { value: best, target: snappedTarget, kind: snappedKind };
  };

  const getSnappedPosition = (x: number, y: number, width: number, height: number) => {
    const maxX = Math.max(0, originalCanvasSize.width - width);
    const maxY = Math.max(0, originalCanvasSize.height - height);
    const centerX = Math.max(0, (originalCanvasSize.width - width) / 2);
    const centerY = Math.max(0, (originalCanvasSize.height - height) / 2);
    const snappedX = snapCoordinate(
      x,
      [
        { value: 0, kind: 'min' },
        { value: centerX, kind: 'center' },
        { value: maxX, kind: 'max' },
      ],
      snapThreshold
    );
    const snappedY = snapCoordinate(
      y,
      [
        { value: 0, kind: 'min' },
        { value: centerY, kind: 'center' },
        { value: maxY, kind: 'max' },
      ],
      snapThreshold
    );
    const anchorX = snappedX.kind
      ? snappedX.value + (snappedX.kind === 'center' ? width / 2 : snappedX.kind === 'max' ? width : 0)
      : undefined;
    const anchorY = snappedY.kind
      ? snappedY.value + (snappedY.kind === 'center' ? height / 2 : snappedY.kind === 'max' ? height : 0)
      : undefined;
    setSnapGuides({
      x: anchorX,
      y: anchorY,
    });
    return { x: snappedX.value, y: snappedY.value };
  };

  const getSnappedResize = (x: number, y: number, width: number, height: number) => {
    const maxWidth = originalCanvasSize.width;
    const maxHeight = originalCanvasSize.height;
    let nextX = x;
    let nextY = y;
    let nextWidth = width;
    let nextHeight = height;

    const right = nextX + nextWidth;
    const bottom = nextY + nextHeight;

    if (Math.abs(nextX) <= snapThreshold) {
      nextWidth = right;
      nextX = 0;
    }
    if (Math.abs(nextY) <= snapThreshold) {
      nextHeight = bottom;
      nextY = 0;
    }

    if (Math.abs(maxWidth - (nextX + nextWidth)) <= snapThreshold) {
      nextWidth = maxWidth - nextX;
    }
    if (Math.abs(maxHeight - (nextY + nextHeight)) <= snapThreshold) {
      nextHeight = maxHeight - nextY;
    }

    if (nextX < 0) nextX = 0;
    if (nextY < 0) nextY = 0;
    if (nextX + nextWidth > maxWidth) nextWidth = Math.max(10, maxWidth - nextX);
    if (nextY + nextHeight > maxHeight) nextHeight = Math.max(10, maxHeight - nextY);

    return {
      x: Math.max(0, nextX),
      y: Math.max(0, nextY),
      width: Math.max(10, nextWidth),
      height: Math.max(10, nextHeight),
    };
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedGroup) return;

      const { groupType, id } = selectedGroup;
      let groupToUpdate;
      if (groupType === 'main') groupToUpdate = layout.main;
      if (groupType === 'locked') groupToUpdate = layout.locked;
      if (groupType === 'preparing' && layout.preparing) {
        groupToUpdate = layout.preparing.find(g => g.id === id);
      }

      if (!groupToUpdate) return;

      let newX = groupToUpdate.x;
      let newY = groupToUpdate.y;

      switch (e.key) {
        case 'ArrowUp':
          newY -= 1;
          break;
        case 'ArrowDown':
          newY += 1;
          break;
        case 'ArrowLeft':
          newX -= 1;
          break;
        case 'ArrowRight':
          newX += 1;
          break;
        default:
          return;
      }
      updateGroup(groupType, id, { x: newX, y: newY });
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedGroup, layout, updateGroup]);

  const renderGroup = (group: any, groupType: 'main' | 'locked' | 'preparing') => (
    <Rnd
      key={group.id}
      position={{
        x: group.x,
        y: group.y,
      }}
      size={{
        width: group.width,
        height: group.height,
      }}
      onDragStart={() => {
        setSelectedGroup({ groupType, id: group.id });
      }}
      onDrag={(_e, d) => {
        const snapped = getSnappedPosition(d.x, d.y, group.width, group.height);
        updateGroup(groupType, group.id, snapped);
      }}
      onDragStop={(_e, d) => {
        const snapped = getSnappedPosition(d.x, d.y, group.width, group.height);
        updateGroup(groupType, group.id, snapped);
        setSnapGuides({});
      }}
      onResizeStop={(_e, _direction, _ref, delta, position) => {
        const newWidth = group.width + delta.width;
        const newHeight = group.height + delta.height;
        const snapped = getSnappedResize(position.x, position.y, newWidth, newHeight);
        updateGroup(groupType, group.id, snapped);
      }}
      onClick={(e: React.MouseEvent) => {
        if ((e.target as HTMLElement).closest('[data-is-preview="true"]')) {
          return;
        }
        e.stopPropagation();
        setSelectedGroup({ groupType, id: group.id });
      }}
      disableDragging={isEditing || (selectedGroup !== null && selectedGroup.id !== group.id)}
      enableResizing={!(isEditing && selectedGroup?.id === group.id)}
      scale={scale}
      // bounds="parent" // Removed bounds
      minWidth={10 * scale} // Minimum width of 10 pixels (scaled)
      minHeight={10 * scale} // Minimum height of 10 pixels (scaled)
      style={{ border: selectedGroup?.groupType === groupType && selectedGroup?.id === group.id ? '2px solid #39414a' : 'none' }}
    >
      <Group group={group} groupType={groupType} />
    </Rnd>
  );

  return (
    <div
      style={{
        position: 'relative',
        width: originalCanvasSize.width,
        height: originalCanvasSize.height,
        backgroundImage: backgroundImage ? `url(${backgroundImage})` : 'none',
        backgroundSize: '100% 100%',
        backgroundColor: '#0b0e11',
      }}
      onClick={() => {
        if (!isEditing) {
          setSelectedGroup(null);
        }
      }}
    >
      {layout.main && renderGroup(layout.main, 'main')}
      {layout.preparing?.map((group) => renderGroup(group, 'preparing'))}
      {layout.locked && renderGroup(layout.locked, 'locked')}
      {(snapGuides.x !== undefined || snapGuides.y !== undefined) && (
        <>
          {snapGuides.x !== undefined && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: snapGuides.x,
                width: '1px',
                background: 'rgba(199, 210, 224, 0.8)',
                boxShadow: '0 0 6px rgba(199, 210, 224, 0.6)',
                pointerEvents: 'none',
                zIndex: 50,
              }}
            />
          )}
          {snapGuides.y !== undefined && (
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: snapGuides.y,
                height: '1px',
                background: 'rgba(199, 210, 224, 0.8)',
                boxShadow: '0 0 6px rgba(199, 210, 224, 0.6)',
                pointerEvents: 'none',
                zIndex: 50,
              }}
            />
          )}
          {snapGuides.x !== undefined && snapGuides.y !== undefined && (
            <div
              style={{
                position: 'absolute',
                left: snapGuides.x - 4,
                top: snapGuides.y - 4,
                width: '8px',
                height: '8px',
                borderRadius: '999px',
                background: 'rgba(199, 210, 224, 0.9)',
                boxShadow: '0 0 8px rgba(199, 210, 224, 0.8)',
                pointerEvents: 'none',
                zIndex: 51,
              }}
            />
          )}
        </>
      )}
      {overlayImage && (
        <img
          src={overlayImage}
          alt="overlay"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          draggable={false}
        />
      )}
    </div>
  );
};
