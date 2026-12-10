import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/AppError';

export async function listCategories() {
  return prisma.assetCategory.findMany({
    orderBy: { name: 'asc' },
    include: {
      createdBy: { select: { id: true, name: true } },
      _count: { select: { assets: true } },
    },
  });
}

export async function createCategory(
  data: { name: string; description?: string; defaultUsefulLifeYears: number },
  userId: number
) {
  const existing = await prisma.assetCategory.findUnique({ where: { name: data.name } });
  if (existing) {
    throw new AppError(`Category "${data.name}" already exists`, 409);
  }

  return prisma.$transaction(async (tx) => {
    const category = await tx.assetCategory.create({
      data: {
        name: data.name,
        description: data.description,
        defaultUsefulLifeYears: data.defaultUsefulLifeYears,
        createdById: userId,
      },
    });

    await tx.auditLog.create({
      data: {
        entityType: 'CATEGORY',
        entityId: category.id,
        action: 'CREATED',
        newValues: {
          name: category.name,
          defaultUsefulLifeYears: category.defaultUsefulLifeYears,
        },
        performedById: userId,
      },
    });

    return category;
  });
}

export async function updateCategory(
  id: number,
  data: { name?: string; description?: string; defaultUsefulLifeYears?: number },
  userId: number
) {
  const existing = await prisma.assetCategory.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Category not found', 404);
  }

  if (data.name && data.name !== existing.name) {
    const duplicate = await prisma.assetCategory.findUnique({ where: { name: data.name } });
    if (duplicate) {
      throw new AppError(`Category "${data.name}" already exists`, 409);
    }
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.assetCategory.update({
      where: { id },
      data,
    });

    await tx.auditLog.create({
      data: {
        entityType: 'CATEGORY',
        entityId: updated.id,
        action: 'UPDATED',
        oldValues: {
          name: existing.name,
          defaultUsefulLifeYears: existing.defaultUsefulLifeYears,
        },
        newValues: {
          name: updated.name,
          defaultUsefulLifeYears: updated.defaultUsefulLifeYears,
        },
        performedById: userId,
      },
    });

    return updated;
  });
}
