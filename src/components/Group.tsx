import React from 'react';
import { Rnd } from 'react-rnd';
import { type Group as GroupType } from '../types';
import { useScene } from './SceneProvider';
import { useEditing } from './EditingProvider';
import DirtImage from "/dirt.png";

interface GroupProps {
  group: GroupType;
  groupType: 'main' | 'preparing' | 'locked';
}

export const Group: React.FC<GroupProps> = ({ group, groupType }) => {
  const { deleteGroup, setSelectedGroup, updateGroupPosition, selectedGroup, instanceBackgroundImage, lockImages } = useScene();
  const { isEditing, setIsEditing } = useEditing();

  const handleDelete = () => {
    deleteGroup(groupType, group.id);
  };

  const handleEdit = () => {
    setSelectedGroup({ groupType, id: group.id!! });
    setIsEditing(true);
  }

  const renderPreviews = () => {
    const previewTexture = group.instance_background && instanceBackgroundImage ? instanceBackgroundImage : DirtImage;
    const previewStyle: React.CSSProperties = {
      backgroundSize: 'cover',
      backgroundRepeat: 'no-repeat',
      border: '1px solid #2a2f36',
      boxSizing: 'border-box',
      boxShadow: '0 6px 18px rgba(0,0,0,0.35)',
    };
    const pickLockImage = (seed: number) => {
      if (!lockImages.length) return null;
      const weights = lockImages.map((img) => Math.max(0, img.weight ?? 1));
      const total = weights.reduce((sum, w) => sum + w, 0);
      if (total <= 0) return lockImages[0];
      const rand = Math.abs(Math.sin(seed * 9871.123)) * total;
      let acc = 0;
      for (let i = 0; i < lockImages.length; i++) {
        acc += weights[i];
        if (rand <= acc) return lockImages[i];
      }
      return lockImages[lockImages.length - 1];
    };
    const renderLockOverlay = (seed: number) => {
      if (groupType !== 'locked') return null;
      const chosen = pickLockImage(seed);
      if (!chosen) return null;
      return (
        <img
          src={chosen.src}
          alt={chosen.fileName}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            pointerEvents: 'none',
          }}
        />
      );
    };

    if (group.type === 'grid') {
      const cellPadding = Math.max(0, group.padding ?? 0);
      const rows = Math.max(1, group.rows);
      const columns = Math.max(1, group.columns);
      return (
        <div style={{ display: 'flex', flexWrap: 'wrap', width: '100%', height: '100%' }}>
          {Array.from({ length: rows * columns }).map((_, i) => (
            <div key={i} style={{ ...previewStyle, width: `${100 / columns}%`, height: `${100 / rows}%`, padding: cellPadding, position: 'relative' }} data-is-preview="true">
              <img src={previewTexture} alt={"preview"} style={{ width: '100%', height: '100%', objectFit: 'fill' }} draggable={false} onDragStart={(e) => e.preventDefault()} />
              {renderLockOverlay(i + columns)}
            </div>
          ))}
        </div>
      )
    } else {
      if (!group.positions) return null;
      return (
        <div style={{ width: '100%', height: '100%', position: 'relative' }}>
          {group.positions.map((pos, i) => (
            <Rnd
              key={i}
              bounds="parent"
              position={{
                x: pos.x * group.width,
                y: pos.y * group.height,
              }}
              size={{
                width: pos.width * group.width,
                height: pos.height * group.height,
              }}
              onDragStop={(_e, d) => updateGroupPosition(groupType, group.id, i, { x: d.x / group.width, y: d.y / group.height })}
              onResizeStop={(_e, _direction, ref, _delta, newPosition) => {
                const newWidth = parseFloat(ref.style.width) / group.width;
                const newHeight = parseFloat(ref.style.height) / group.height;
                const newX = newPosition.x / group.width;
                const newY = newPosition.y / group.height;
                updateGroupPosition(groupType, group.id, i, { width: newWidth, height: newHeight, x: newX, y: newY });
              }}
              disableDragging={!isEditing}
              enableResizing={isEditing}
            >
              <div
                style={{
                  ...previewStyle,
                  width: '100%',
                  height: '100%',
                  position: 'relative',
                }}
                data-is-preview="true"
              >
                <img src={previewTexture} alt={"preview"} style={{ width: '100%', height: '100%' }} draggable={false} onDragStart={(e) => e.preventDefault()} />
                {renderLockOverlay(i + 1)}
              </div>
            </Rnd>
          ))}
        </div>
      );
    }
  };

  const isSelected = selectedGroup?.id === group.id;

  return (
    <div style={{ width: '100%', height: '100%' }}>
      {!isSelected && (
        <div style={{ position: 'absolute', top: 0, left: 0, backgroundColor: '#101316', color: '#c7d2e0', padding: '2px 6px', fontSize: '0.75em', zIndex: 10, border: '1px solid #2a2f36', borderTop: 'none', borderLeft: 'none' }}>
          {`${groupType.toUpperCase()}${group.cosmetic ? ' • COSMETIC' : ''}`}
        </div>
      )}
      {renderPreviews()}
      <button onClick={handleEdit} style={{ position: 'absolute', top: 5, right: 40 }}>
        Edit
      </button>
      <button onClick={handleDelete} style={{ position: 'absolute', top: 5, right: 5, width: '26px', height: '26px', borderRadius: '6px', padding: 0, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        X
      </button>
    </div>
  );
};
