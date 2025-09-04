import React from 'react';
import { Card, CardContent, CardHeader } from './ui/card';
import { Skeleton } from './ui/skeleton';

interface SkeletonCardProps {
  type: 'clothing' | 'profile' | 'results';
  className?: string;
}

export function SkeletonCard({ type, className = '' }: SkeletonCardProps) {
  if (type === 'clothing') {
    return (
      <Card className={`border-gray-200 ${className}`}>
        <CardContent className="p-4 space-y-4">
          <div className="text-center">
            <Skeleton className="h-6 w-32 mx-auto mb-2" />
          </div>
          
          {/* Product Image Skeleton */}
          <div className="flex justify-center">
            <Skeleton className="w-32 h-40 rounded" />
          </div>

          {/* Product Details Skeleton */}
          <div className="space-y-3 text-center">
            <Skeleton className="h-5 w-48 mx-auto" />
            <Skeleton className="h-6 w-24 mx-auto" />
            <Skeleton className="h-4 w-32 mx-auto" />
          </div>

          <Skeleton className="h-12 w-full rounded" />
        </CardContent>
      </Card>
    );
  }

  if (type === 'profile') {
    return (
      <div className={`space-y-6 ${className}`}>
        <div className="text-center">
          <Skeleton className="w-16 h-16 rounded-full mx-auto mb-4" />
          <Skeleton className="h-8 w-48 mx-auto mb-2" />
          <Skeleton className="h-5 w-64 mx-auto" />
        </div>

        <div className="space-y-4">
          <div>
            <Skeleton className="h-4 w-20 mb-2" />
            <Skeleton className="h-12 w-full" />
          </div>
          <div>
            <Skeleton className="h-4 w-16 mb-2" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (type === 'results') {
    return (
      <div className={`space-y-6 ${className}`}>
        <div className="text-center">
          <Skeleton className="w-16 h-16 rounded-full mx-auto mb-4" />
          <Skeleton className="h-8 w-56 mx-auto mb-2" />
          <Skeleton className="h-5 w-72 mx-auto" />
        </div>

        {/* Try-on image skeleton */}
        <div className="flex justify-center">
          <Skeleton className="w-64 h-80 rounded-lg" />
        </div>

        {/* Fit analysis skeleton */}
        <div className="space-y-4">
          <Skeleton className="h-6 w-40" />
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-8 w-full" />
            </div>
          </div>
        </div>

        {/* Recommendations skeleton */}
        <div className="space-y-3">
          <Skeleton className="h-6 w-36" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-4/6" />
          </div>
        </div>
      </div>
    );
  }

  return null;
}