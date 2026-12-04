// Write the person segmentation mask of a photo (macOS Vision, accurate quality) as a grayscale PNG of the same size.
// It runs on the Mac, with no download. scripts/photo_outline.py takes the mask with --mask (after the same --crop).
//
//     swift scripts/person_mask.swift photo.jpg mask.png
import Foundation
import Vision
import CoreImage
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count == 3 else { print("usage: personmask IN OUT.png"); exit(2) }
let url = URL(fileURLWithPath: args[1])
guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
      let cg = CGImageSourceCreateImageAtIndex(src, 0, nil) else { print("cannot read"); exit(1) }
let req = VNGeneratePersonSegmentationRequest()
req.qualityLevel = .accurate
req.outputPixelFormat = kCVPixelFormatType_OneComponent8
try VNImageRequestHandler(cgImage: cg, options: [:]).perform([req])
guard let buf = req.results?.first?.pixelBuffer else { print("no person"); exit(1) }
var mask = CIImage(cvPixelBuffer: buf)
mask = mask.transformed(by: CGAffineTransform(scaleX: CGFloat(cg.width) / mask.extent.width,
                                              y: CGFloat(cg.height) / mask.extent.height))
let ctx = CIContext()
let out = URL(fileURLWithPath: args[2])
try ctx.writePNGRepresentation(of: mask, to: out, format: .L8, colorSpace: CGColorSpace(name: CGColorSpace.linearGray)!)
print("mask \(cg.width)x\(cg.height) from \(CVPixelBufferGetWidth(buf))x\(CVPixelBufferGetHeight(buf))")
